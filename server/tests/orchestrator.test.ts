import { afterEach, describe, expect, it } from 'vitest';
import type { LlmClient, LlmRequest } from '../src/infrastructure/llm/llm.port.js';
import { MockLlmClient } from '../src/infrastructure/llm/mock-llm.js';
import { ACCUSE_DROPPED, ACCUSE_HOW, ACCUSE_WHEN, RESTART_CONFIRM, RESTART_DONE, RESTART_KEPT, accuseConfirm, accuseWho, accuseWhy, toMessages } from '../src/modules/orchestration/orchestrator.js';
import { TURN_HANDLER, type TurnEvent, type TurnHandler } from '../src/modules/orchestration/turn.js';
import type { CharacterRef } from '../src/modules/voice/store.js';
import { BOOK, createTestApp, HOST, MemoryVoiceStore, SUSPECT } from './helpers.js';

/** Records each request, then answers like the mock. */
class SpyLlm implements LlmClient {
  provider = 'spy';
  model = 'spy-1';
  requests: LlmRequest[] = [];
  fail = false;
  private readonly mock = new MockLlmClient();
  async *stream(request: LlmRequest) {
    this.requests.push(request);
    if (this.fail) throw new Error('provider down');
    yield* this.mock.stream(request);
  }
}

let close: (() => Promise<void>) | null = null;
afterEach(async () => {
  await close?.();
  close = null;
});

async function setup() {
  const store = new MemoryVoiceStore();
  const llm = new SpyLlm();
  const app = await createTestApp({ store, llm });
  close = () => app.close();
  const handler = app.get<TurnHandler>(TURN_HANDLER);
  const say = async (character: CharacterRef, utterance: string, lastReply = '') => {
    const events: TurnEvent[] = [];
    for await (const e of handler.handle({ callSessionId: 'cs-1', investigationId: 'inv-1', character, utterance, lastReply, signal: new AbortController().signal })) events.push(e);
    const text = events.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text).join('');
    return { events, text };
  };
  return { store, llm, say, app };
}

const ref = (slug: string) => {
  const c = BOOK.character(slug)!;
  return { id: c.id, slug: c.slug, name: c.name, voice: c.voice };
};

describe('orchestrator', () => {
  it('switches to a suspect with their authored greeting and no LLM call', async () => {
    const { say, llm } = await setup();
    const { events, text } = await say(HOST, 'Can I speak to Margaret please?');
    expect(events[0]).toEqual({ type: 'switch', character: SUSPECT });
    expect(text).toBe(BOOK.character('margaret-crane')!.greeting);
    expect(llm.requests).toHaveLength(0);
  });

  it('unlocks a statement only from the right suspect, saves it, and tells the LLM to say it', async () => {
    const { say, store, llm } = await setup();
    await say(ref('daniel-reyes'), 'Where were you this evening?');
    expect(store.inv.discovered).not.toContain('m-alibi');

    const { text } = await say(SUSPECT, 'Where were you this evening?');
    expect(store.inv.discovered).toContain('m-alibi');
    expect(store.found.get('m-alibi')?.from).toBe('margaret-crane');
    const request = llm.requests.at(-1)!;
    expect(request.turnInstruction).toMatch(/Operator note: in this reply/);
    expect(request.system).toContain('You are Margaret Crane');
    expect(request.system).not.toContain(BOOK.character('daniel-reyes')!.secrets[0]);
    expect(text.length).toBeGreaterThan(10);
  });

  it('holds back when nothing is unlocked, and never repeats a discovery', async () => {
    const { say, store, llm } = await setup();
    await say(SUSPECT, 'Where were you this evening?');
    await say(SUSPECT, 'Where were you this evening?');
    expect(store.inv.discovered.filter((k) => k === 'm-alibi')).toHaveLength(1);
    expect(llm.requests.at(-1)!.turnInstruction).toMatch(/nothing new is unlocked/);
  });

  it('gives hints from the host and counts them', async () => {
    const { say, store, llm } = await setup();
    await say(HOST, "I'm stuck, give me a hint");
    expect(store.inv.hintsUsed).toBe(1);
    expect(llm.requests.at(-1)!.turnInstruction).toMatch(/Give the detective this hint/);
  });

  it('reads the case code, repeats, and says goodbye with a hangup', async () => {
    const { say } = await setup();
    expect((await say(HOST, "What's my case code?")).text).toMatch(/K, 7, M|K 7 M|K\. 7\. M/);
    expect((await say(SUSPECT, 'Say that again?', 'I was in the drawing room.')).text).toBe('I was in the drawing room.');
    const bye = await say(HOST, 'Goodbye');
    expect(bye.events.at(-1)).toEqual({ type: 'hangup' });
  });

  it('starts over only after the player confirms, then closes the case and hangs up', async () => {
    const { say, store, llm } = await setup();
    expect((await say(HOST, 'I want to start over')).text).toBe(RESTART_CONFIRM);
    expect(store.inv.status).toBe('active');
    const done = await say(HOST, 'Yes', RESTART_CONFIRM);
    expect(done.text).toBe(RESTART_DONE);
    expect(done.events.at(-1)).toEqual({ type: 'hangup' });
    expect(store.inv.status).toBe('abandoned');
    expect(llm.requests).toHaveLength(0);
  });

  it('keeps the case when the player says no, and treats anything else as a normal turn', async () => {
    const { say, store } = await setup();
    expect((await say(HOST, 'No, carry on', RESTART_CONFIRM)).text).toBe(RESTART_KEPT);
    expect((await say(HOST, 'Who found the body?', RESTART_CONFIRM)).text).not.toBe(RESTART_DONE);
    expect((await say(HOST, 'Yes', 'Who do you want to speak to?')).text).not.toBe(RESTART_DONE);
    expect(store.inv.status).toBe('active');
  });

  it('takes an accusation on the call: who, why, how, when, then the arrest and the verdict', async () => {
    const { say, store, llm } = await setup();
    expect((await say(HOST, 'I think it was Daniel')).text).toBe(accuseWhy('Daniel Reyes'));
    expect((await say(HOST, 'He was stealing from the company and Victor found out')).text).toBe(ACCUSE_HOW);
    expect((await say(HOST, 'He crushed the tablets into the brandy decanter')).text).toBe(ACCUSE_WHEN);
    expect((await say(HOST, 'Just before Victor locked the door')).text).toBe(accuseConfirm('Daniel Reyes'));
    expect(store.inv.status).toBe('active');
    const verdict = await say(HOST, 'Yes');
    expect(verdict.text).toMatch(/^You were right, detective\. .*The case is closed, with a score of \d+ out of 100\./);
    expect(verdict.events.at(-1)).toEqual({ type: 'hangup' });
    expect(store.inv.status).toBe('completed');
    expect(store.inv.pendingAccusation).toBeNull();
    expect(llm.requests).toHaveLength(0);
  });

  it('asks who first when no name is given, and tells a wrong accusation the truth', async () => {
    const { say, store } = await setup();
    expect((await say(HOST, 'I want to make an accusation')).text).toBe(accuseWho(BOOK));
    expect((await say(HOST, 'The butler')).text).toMatch(/I need one name/);
    expect((await say(HOST, 'Margaret')).text).toBe(accuseWhy('Margaret Crane'));
    await say(HOST, 'For the inheritance');
    await say(HOST, 'Poison in his glass');
    await say(HOST, 'After ten');
    expect((await say(HOST, 'Maybe')).text).toMatch(/Yes or no/);
    const verdict = await say(HOST, 'Yes, arrest her');
    expect(verdict.text).toMatch(/^I am afraid not, detective\. It was not Margaret Crane\./);
    expect(store.inv.status).toBe('completed');
  });

  it('drops the accusation when the caller backs out, and ignores one left from another call', async () => {
    const { say, store } = await setup();
    await say(HOST, 'Daniel did it');
    expect((await say(HOST, 'Actually, never mind')).text).toBe(ACCUSE_DROPPED);
    expect(store.inv.pendingAccusation).toBeNull();
    store.inv.pendingAccusation = { callSessionId: 'an-old-call', step: 'confirm', culprit: 'daniel-reyes', motive: null, method: null, time: null, said: [] };
    expect((await say(HOST, 'Yes')).text).not.toMatch(/You were right/);
    expect(store.inv.pendingAccusation).toBeNull();
    expect(store.inv.status).toBe('active');
  });

  it('sends a person outside the case back to the host', async () => {
    const { say } = await setup();
    const { events, text } = await say(SUSPECT, 'Can I speak to the butler?');
    expect(events[0]).toEqual({ type: 'switch', character: HOST });
    expect(text).toMatch(/not part of this case/);
  });

  it('falls back to the character line when the LLM fails, keeping the discovery', async () => {
    const { say, store, llm } = await setup();
    llm.fail = true;
    const { text } = await say(SUSPECT, 'Where were you this evening?');
    expect(text).toBe(BOOK.character('margaret-crane')!.fallbackLine);
    expect(store.inv.discovered).toContain('m-alibi');
  });

  it('remembers earlier turns with the same character across calls', async () => {
    const { say, store, llm } = await setup();
    await store.recordTurn({ callSessionId: 'cs-0', investigationId: 'inv-1', characterId: SUSPECT.id, speaker: 'player', content: 'Did you love him?' });
    await store.recordTurn({ callSessionId: 'cs-0', investigationId: 'inv-1', characterId: SUSPECT.id, speaker: 'character', content: 'Thirty one years, detective.' });
    await say(SUSPECT, 'And the will?');
    expect(llm.requests.at(-1)!.messages).toEqual([
      { role: 'user', content: 'Did you love him?' },
      { role: 'assistant', content: 'Thirty one years, detective.' },
      { role: 'user', content: 'And the will?' },
    ]);
  });

  it('closed cases do not play on', async () => {
    const { say, store } = await setup();
    store.inv.status = 'completed';
    expect((await say(HOST, 'hello')).text).toMatch(/case is closed/);
  });
});

describe('toMessages', () => {
  it('merges same speaker turns, drops a leading assistant turn and the already saved player line', () => {
    expect(
      toMessages(
        [
          { speaker: 'character', content: 'Hello.' },
          { speaker: 'player', content: 'a' },
          { speaker: 'player', content: 'b' },
          { speaker: 'character', content: 'c' },
          { speaker: 'player', content: 'now' },
        ],
        'now',
      ),
    ).toEqual([
      { role: 'user', content: 'a\nb' },
      { role: 'assistant', content: 'c' },
      { role: 'user', content: 'now' },
    ]);
  });
});
