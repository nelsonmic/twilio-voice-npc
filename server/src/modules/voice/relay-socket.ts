import type { Logger } from 'pino';
import { endSession, endWithHandoff, parseInbound, textToken, voiceConfig, type OutboundRelayMessage } from '../../infrastructure/twilio/relay-messages.js';
import type { TurnHandler } from '../orchestration/turn.js';
import type { CharacterRef, RelaySession, VoiceStore } from './store.js';

/** The slice of a WebSocket the handler needs, so tests can drive it without a network. */
export interface RelaySocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: 'message', listener: (data: Buffer | string) => void): unknown;
  on(event: 'close', listener: () => void): unknown;
}

export interface RelayDeps {
  store: VoiceStore;
  handler: TurnHandler;
  log: Logger;
  /** PRD 4.3: `config` switches the voice inside the session; `handoff` reconnects through <Connect action>. */
  switchMode: 'config' | 'handoff';
  /** The call ends politely after this long (LIMIT_CALL_MINUTES). */
  callLimitMs: number;
  /** Rough speaking time per word, to let a goodbye finish before the session ends. */
  msPerWord?: number;
}

export const TIME_UP_LINE = 'We are out of time for this call, detective. Call back whenever you are ready to carry on.';
export const LOST_THREAD_LINE = 'Sorry, I lost my train of thought. Could you say that again?';

/**
 * One Conversation Relay session. Twilio does speech to text and text to speech; we receive
 * `prompt` text and stream `text` tokens back (PRD 15.3), switching voices on the way.
 */
export function handleRelaySession(socket: RelaySocket, session: RelaySession, deps: RelayDeps): void {
  const log = deps.log.child({ callSid: session.twilioCallSid, callSessionId: session.callSessionId });
  const msPerWord = deps.msPerWord ?? 420;
  let active: CharacterRef = session.activeCharacter;
  let current: AbortController | null = null;
  let lastReply = '';
  let closed = false;
  let ending = false;
  const timers = new Set<NodeJS.Timeout>();

  const send = (message: OutboundRelayMessage) => {
    if (!closed) socket.send(JSON.stringify(message));
  };
  const later = (ms: number, fn: () => void) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  const speakingTime = (text: string) => 1000 + text.split(/\s+/).length * msPerWord;
  const hangUpAfter = (text: string) => {
    ending = true;
    later(speakingTime(text), () => send(endSession()));
  };
  const record = (character: CharacterRef, content: string, interrupted = false) =>
    deps.store
      .recordTurn({ callSessionId: session.callSessionId, investigationId: session.investigationId, characterId: character.id, speaker: 'character', content, interrupted })
      .catch((err) => log.error({ err }, 'recordTurn failed'));

  const respond = async (utterance: string, playerTurnSaved: Promise<unknown>) => {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const started = Date.now();
    let firstTokenMs: number | null = null;
    let spoken = '';
    let speaker = active;
    let hangup = false;
    // Text from one speaker is saved before a switch, so each line is filed under who said it.
    const flush = async () => {
      const text = spoken.trim();
      spoken = '';
      if (!text) return;
      lastReply = text;
      await playerTurnSaved; // transcript order: the player's line first
      await record(speaker, text);
    };
    try {
      for await (const event of deps.handler.handle({
        callSessionId: session.callSessionId,
        investigationId: session.investigationId,
        character: active,
        utterance,
        lastReply,
        signal: controller.signal,
      })) {
        if (controller.signal.aborted) return;
        if (event.type === 'text') {
          if (firstTokenMs === null) firstTokenMs = Date.now() - started;
          spoken += event.text;
          send(textToken(event.text));
        } else if (event.type === 'switch') {
          await flush();
          if (deps.switchMode === 'handoff') {
            log.info({ to: event.character.slug }, 'switch by handoff');
            send(endWithHandoff({ nextCharacterId: event.character.id }));
            return;
          }
          send(voiceConfig(event.character.voice));
          active = speaker = event.character;
          log.info({ to: event.character.slug }, 'switched voice');
        } else if (event.type === 'hangup') {
          hangup = true;
        }
      }
      if (controller.signal.aborted) return;
      send(textToken('', true));
      const said = spoken;
      log.info({ firstTokenMs, totalMs: Date.now() - started, character: speaker.slug }, 'reply sent');
      await flush();
      if (hangup) hangUpAfter(said);
    } catch (error) {
      if (controller.signal.aborted) return;
      // PRD 20.1: a failure must not crash the call or leave it silent.
      log.error({ err: error }, 'reply failed');
      send(textToken(LOST_THREAD_LINE, true));
    } finally {
      if (current === controller) current = null;
    }
  };

  // The call time limit (PRD 27): finish politely rather than cut the line.
  later(deps.callLimitMs, () => {
    if (closed || ending) return;
    current?.abort();
    current = null;
    log.info('call time limit reached');
    send(textToken(TIME_UP_LINE, true));
    void record(active, TIME_UP_LINE);
    hangUpAfter(TIME_UP_LINE);
  });

  socket.on('message', (data) => {
    const message = parseInbound(data.toString());
    if (!message) {
      log.warn('unparseable relay message ignored');
      return;
    }
    switch (message.type) {
      case 'setup':
        log.info({ relaySessionId: message.sessionId, connectionType: message.connectionType ?? 'initial' }, 'relay setup');
        void deps.store.markLive(session.callSessionId, message.sessionId).catch((err) => log.error({ err }, 'markLive failed'));
        break;
      case 'prompt': {
        if (!message.last || ending) break; // partial prompts only come when partialPrompts is on
        const saved = deps.store
          .recordTurn({ callSessionId: session.callSessionId, investigationId: session.investigationId, characterId: active.id, speaker: 'player', content: message.voicePrompt })
          .catch((err) => log.error({ err }, 'recordTurn failed'));
        void respond(message.voicePrompt, saved);
        break;
      }
      case 'interrupt': {
        const wasSpeaking = current !== null;
        current?.abort();
        current = null;
        log.info({ ms: message.durationUntilInterruptMs }, 'caller interrupted');
        if (wasSpeaking || message.utteranceUntilInterrupt) void record(active, message.utteranceUntilInterrupt, true);
        break;
      }
      case 'dtmf':
        log.info({ digit: message.digit }, 'dtmf');
        break;
      case 'info':
        log.debug({ name: message.name, value: message.value }, 'relay info');
        break;
      case 'error':
        log.error({ description: message.description }, 'relay error');
        break;
    }
  });

  socket.on('close', () => {
    closed = true;
    current?.abort();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    log.info('relay socket closed');
  });
}
