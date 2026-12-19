import { Inject, Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { CLOCK, type Clock } from '../../infrastructure/clock.js';
import { LLM_CLIENT, type LlmClient, type LlmMessage, type LlmRequest } from '../../infrastructure/llm/llm.port.js';
import { MockLlmClient } from '../../infrastructure/llm/mock-llm.js';
import { discover, nextHint, revealLine } from '../game/engine.js';
import { GAME_STORE, STORY_CATALOG, type GameStore, type InvestigationState, type MemoryTurn, type PendingAccusation, type StoryCatalog } from '../game/game.store.js';
import { confirmation, detectIntent, listSuspects, matchOption, suspectNamed } from '../game/intent.js';
import { words, mentionsAny } from '../game/text.js';
import { CaseClosed, CaseService } from '../case/case.service.js';
import { USAGE_LEDGER, type UsageLedger } from '../limits/usage.js';
import { caseCodeLine } from '../players/phone.js';
import type { BookCharacter, StoryBook } from '../story/story-book.js';
import type { CharacterRef } from '../voice/store.js';
import { HOLD_NOTE, hostNote, revealNote, systemPrompt } from './prompt.js';
import type { TurnContext, TurnEvent, TurnHandler } from './turn.js';

/** Starting over loses the case, so the inspector checks first. Kept exact: the next turn matches on it. */
export const RESTART_CONFIRM = 'Start over? That closes this case for good, and your next call opens a new one with a new case code. Say yes to start over, or no to carry on.';
export const RESTART_DONE = 'Done. This case is closed. Call back whenever you are ready, and I will open a fresh one with a new case code.';
export const RESTART_KEPT = 'Right, we carry on with this case. Who do you want to speak to?';

/** Naming the killer to the inspector: who, then why, how and when, then "shall I make the arrest?". */
export const ACCUSE_HOW = 'And how was it done?';
export const ACCUSE_WHEN = 'And when did it happen?';
export const ACCUSE_CONFIRM_AGAIN = 'Yes or no, detective. Shall I make the arrest?';
export const ACCUSE_DROPPED = 'All right, we hold off for now. Keep digging, and tell me when you are sure. Who do you want to speak to?';
const ACCUSE_CANCEL = ['never mind', 'nevermind', 'cancel', 'not yet', 'forget it', 'hold off', 'not sure', 'im not sure', 'stop', 'wait'];
export const accuseWho = (book: StoryBook) => `Who do you think did it, detective? ${listSuspects(book)}?`;
export const accuseWhy = (name: string) => `${name}. That is a serious charge, so convince me. Why did they do it?`;
export const accuseConfirm = (name: string) => `Then that is your accusation against ${name}, and it is final. Shall I make the arrest?`;

/** Turns of memory per character (PRD 8.5), across calls. */
export const MEMORY_TURNS = 12;

export const toRef = (c: BookCharacter): CharacterRef => ({ id: c.id, slug: c.slug, name: c.name, voice: c.voice });

/**
 * The voice orchestrator (PRD 15.4). Per turn: load state, detect the intent by rules, let the
 * engine decide what is discovered, save it, then have the LLM voice only that. Switches,
 * repeats, goodbyes and the case code never touch the LLM, so they are instant and free.
 */
@Injectable()
export class Orchestrator implements TurnHandler {
  private readonly fallbackLlm = new MockLlmClient();

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(GAME_STORE) private readonly store: GameStore,
    @Inject(STORY_CATALOG) private readonly catalog: StoryCatalog,
    @Inject(LLM_CLIENT) private readonly llm: LlmClient,
    @Inject(USAGE_LEDGER) private readonly usage: UsageLedger,
    @Inject(CLOCK) private readonly clock: Clock,
    @InjectPinoLogger(Orchestrator.name) private readonly logger: PinoLogger,
    private readonly cases: CaseService,
  ) {}

  async *handle(ctx: TurnContext): AsyncIterable<TurnEvent> {
    const state = await this.store.investigation(ctx.investigationId);
    const book = state ? await this.catalog.book(state.storyTemplateId) : null;
    const speaker = book?.characterById(ctx.character.id);
    if (!state || !book || !speaker) {
      this.logger.error({ investigationId: ctx.investigationId }, 'turn without a playable investigation');
      yield { type: 'text', text: 'Sorry, I have lost the case file. Please call back in a minute.' };
      return;
    }
    if (state.status !== 'active') {
      yield { type: 'text', text: 'This case is closed, detective. Your results are in your case file.' };
      return;
    }

    // A spoken accusation part way through: the inspector's questions take every answer until it is filed or dropped.
    const pending = state.pendingAccusation;
    if (pending && pending.callSessionId !== ctx.callSessionId) await this.store.setPendingAccusation(state.id, null);
    else if (pending && speaker.isHost) {
      yield* this.continueAccusation(ctx, state, book, pending);
      return;
    }

    // The answer to "start over?" comes as the very next turn; anything but yes or no is a normal turn.
    if (speaker.isHost && ctx.lastReply === RESTART_CONFIRM) {
      const answer = confirmation(ctx.utterance);
      if (answer === 'yes') {
        await this.store.abandon(state.id);
        this.logger.info({ investigationId: state.id }, 'case restarted by the player');
        yield { type: 'text', text: RESTART_DONE };
        yield { type: 'hangup' };
        return;
      }
      if (answer === 'no') {
        yield { type: 'text', text: RESTART_KEPT };
        return;
      }
    }

    const intent = detectIntent(book, speaker.slug, ctx.utterance);
    this.logger.info({ intent: intent.kind, character: speaker.slug }, 'turn');
    switch (intent.kind) {
      case 'end':
        yield { type: 'text', text: speaker.isHost ? 'Good work today, detective. Call back whenever you are ready.' : 'Goodbye, detective.' };
        yield { type: 'hangup' };
        return;
      case 'repeat':
        yield { type: 'text', text: ctx.lastReply || speaker.greeting };
        return;
      case 'case-code':
        yield { type: 'text', text: `${caseCodeLine(state.caseCode)} Type it on the website to open your case file.` };
        return;
      case 'restart':
        yield { type: 'text', text: RESTART_CONFIRM };
        return;
      case 'accuse': {
        const culprit = intent.culprit?.slug ?? null;
        await this.store.setPendingAccusation(state.id, {
          callSessionId: ctx.callSessionId,
          step: culprit ? 'why' : 'who',
          culprit,
          motive: null,
          method: null,
          time: null,
          said: [ctx.utterance],
        });
        this.logger.info({ culprit }, 'accusation started');
        yield { type: 'text', text: intent.culprit ? accuseWhy(intent.culprit.name) : accuseWho(book) };
        return;
      }
      case 'switch-unknown': {
        if (!speaker.isHost) {
          yield* this.switchTo(ctx, book.host, null);
        }
        yield { type: 'text', text: `That person is not part of this case. You can speak with ${listSuspects(book)}.` };
        return;
      }
      case 'switch':
        yield* this.switchTo(ctx, intent.to, intent.to.greeting);
        return;
      case 'hint':
      case 'question':
        break;
    }

    // A question (or a hint request): the engine decides, the LLM voices.
    const known = book.known(state.discovered);
    const found = discover(book, known, speaker.slug, ctx.utterance);
    const newKeys = [...found.revealed, ...found.derived];
    if (newKeys.length) {
      await this.store.addDiscoveries({ investigationId: state.id, callSessionId: ctx.callSessionId, characterSlug: speaker.slug, keys: newKeys });
      for (const k of newKeys) known.add(k);
      this.logger.info({ keys: newKeys, character: speaker.slug }, 'discovered');
    }

    const revealLines = found.revealed.map((k) => revealLine(book, k));
    let note: string;
    let mock: LlmRequest['mock'];
    if (revealLines.length) {
      note = revealNote(revealLines);
      mock = { speaker: speaker.shortName, reveal: revealLines };
    } else if (speaker.isHost) {
      const hint = intent.kind === 'hint' ? nextHint(book, known) : null;
      if (intent.kind === 'hint') await this.store.useHint(state.id);
      note = hostNote(book, known, hint);
      mock = {
        speaker: speaker.shortName,
        reveal: hint ? [hint] : undefined,
        deflect: intent.kind === 'hint' ? 'You have found every lead I know of. When you are ready, tell me who did it.' : `Ask me for a hint, or ask to speak to ${listSuspects(book)}.`,
      };
    } else {
      note = HOLD_NOTE;
      mock = { speaker: speaker.shortName, deflect: 'I have told you what I know, detective. Try one of the others.' };
    }

    const history = await this.store.recentTurns({ investigationId: state.id, characterId: speaker.id, limit: MEMORY_TURNS });
    yield* this.speak(ctx, speaker, {
      system: systemPrompt(book, speaker),
      messages: toMessages(history, ctx.utterance),
      turnInstruction: note,
      maxOutputTokens: this.env.LLM_MAX_OUTPUT_TOKENS,
      signal: ctx.signal,
      mock,
    });
  }

  /** One answer in the accusation: store it, then ask the next question, or file it and give the verdict. */
  private async *continueAccusation(ctx: TurnContext, state: InvestigationState, book: StoryBook, pending: PendingAccusation): AsyncIterable<TurnEvent> {
    const say = (text: string): TurnEvent => ({ type: 'text', text });
    const text = words(ctx.utterance);
    const plain = detectIntent(book, book.host.slug, ctx.utterance);
    if (plain.kind === 'repeat') {
      yield say(ctx.lastReply || accuseWho(book));
      return;
    }
    if (plain.kind === 'end') {
      await this.store.setPendingAccusation(state.id, null);
      yield say('Good work today, detective. Call back whenever you are ready.');
      yield { type: 'hangup' };
      return;
    }
    const answer = pending.step === 'confirm' ? confirmation(ctx.utterance) : null;
    if (answer === 'no' || (pending.step !== 'confirm' && mentionsAny(text, ACCUSE_CANCEL))) {
      await this.store.setPendingAccusation(state.id, null);
      this.logger.info('accusation dropped');
      yield say(ACCUSE_DROPPED);
      return;
    }

    const next: PendingAccusation = { ...pending, said: pending.step === 'confirm' ? pending.said : [...pending.said, ctx.utterance] };
    const name = (slug: string | null) => (slug ? (book.character(slug)?.name ?? slug) : 'them');
    const { accusation } = book.content;
    switch (pending.step) {
      case 'who': {
        const culprit = suspectNamed(book, text);
        if (!culprit) {
          yield say(`I need one name, detective: ${listSuspects(book)}?`);
          return;
        }
        await this.store.setPendingAccusation(state.id, { ...next, step: 'why', culprit: culprit.slug });
        yield say(accuseWhy(culprit.name));
        return;
      }
      case 'why':
        await this.store.setPendingAccusation(state.id, { ...next, step: 'how', motive: matchOption(accusation.motives, ctx.utterance) });
        yield say(ACCUSE_HOW);
        return;
      case 'how':
        await this.store.setPendingAccusation(state.id, { ...next, step: 'when', method: matchOption(accusation.methods, ctx.utterance) });
        yield say(ACCUSE_WHEN);
        return;
      case 'when':
        await this.store.setPendingAccusation(state.id, { ...next, step: 'confirm', time: matchOption(accusation.times, ctx.utterance) });
        yield say(accuseConfirm(name(pending.culprit)));
        return;
      case 'confirm': {
        if (answer !== 'yes' || !pending.culprit) {
          yield say(ACCUSE_CONFIRM_AGAIN);
          return;
        }
        await this.store.setPendingAccusation(state.id, null);
        try {
          const result = await this.cases.accuseByCall(state.id, {
            culprit: pending.culprit,
            motive: pending.motive,
            method: pending.method,
            time: pending.time,
            explanation: pending.said.join(' '),
          });
          this.logger.info({ isCorrect: result.isCorrect, score: result.score }, 'accusation filed by call');
          const scored = `The case is closed, with a score of ${result.score} out of ${result.maxScore}. The full verdict is in your case file.`;
          yield say(
            result.isCorrect
              ? `You were right, detective. ${result.truth.solution} ${scored} Well done.`
              : `I am afraid not, detective. It was not ${name(pending.culprit)}. ${result.truth.solution} ${scored}`,
          );
        } catch (error) {
          if (!(error instanceof CaseClosed)) throw error;
          yield say('This case is already closed, detective. Your results are in your case file.');
        }
        yield { type: 'hangup' };
        return;
      }
    }
  }

  private async *switchTo(ctx: TurnContext, to: BookCharacter, greeting: string | null): AsyncIterable<TurnEvent> {
    await this.store.setActiveCharacter({ callSessionId: ctx.callSessionId, investigationId: ctx.investigationId, characterId: to.id });
    yield { type: 'switch', character: toRef(to) };
    if (greeting) yield { type: 'text', text: greeting };
  }

  /** Streams the reply. Over the daily token cap it uses the mock, which still says the unlocked facts. */
  private async *speak(ctx: TurnContext, speaker: BookCharacter, request: LlmRequest): AsyncIterable<TurnEvent> {
    const now = this.clock.now();
    const overCap = (await this.usage.today(now)).llmTokens >= this.env.CAP_DAILY_LLM_TOKENS;
    if (overCap) this.logger.warn('daily LLM token cap reached: answering with the mock');
    const llm = overCap ? this.fallbackLlm : this.llm;
    let said = false;
    try {
      for await (const chunk of llm.stream(request)) {
        if (ctx.signal.aborted) return;
        if (chunk.type === 'text') {
          said = true;
          yield { type: 'text', text: chunk.text };
        } else if (llm !== this.fallbackLlm) {
          void this.usage.add({ llmInputTokens: chunk.inputTokens, llmOutputTokens: chunk.outputTokens }, now).catch((err) => this.logger.error({ err }, 'usage add failed'));
        }
      }
    } catch (err) {
      if (ctx.signal.aborted) return;
      // PRD 20.1: a model failure never leaves the line silent. The unlocked facts stay saved.
      this.logger.error({ err, provider: llm.provider }, 'LLM failed');
      if (!said) yield { type: 'text', text: speaker.fallbackLine };
      return;
    }
    if (!said && !ctx.signal.aborted) yield { type: 'text', text: speaker.fallbackLine };
  }
}

/** History plus the new line, as strictly alternating messages that start with the player. */
export function toMessages(history: MemoryTurn[], utterance: string): LlmMessage[] {
  const turns = [...history];
  const last = turns.at(-1);
  if (last?.speaker === 'player' && last.content.trim() === utterance.trim()) turns.pop(); // already saved by the socket
  turns.push({ speaker: 'player', content: utterance });
  const out: LlmMessage[] = [];
  for (const t of turns) {
    const role = t.speaker === 'player' ? 'user' : 'assistant';
    const prev = out.at(-1);
    if (prev?.role === role) prev.content += `\n${t.content}`;
    else out.push({ role, content: t.content });
  }
  while (out[0]?.role === 'assistant') out.shift();
  return out;
}
