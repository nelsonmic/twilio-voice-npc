import { test } from 'vitest';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { Logger } from 'pino';
import type { TurnContext, TurnEvent, TurnHandler } from '../src/modules/orchestration/turn.js';
import { handleRelaySession, TIME_UP_LINE, type RelayDeps } from '../src/modules/voice/relay-socket.js';
import { HOST, MemoryVoiceStore, SUSPECT } from './helpers.js';

const silentLog = { child: () => silentLog, info() {}, warn() {}, error() {}, debug() {} } as unknown as Logger;

class FakeSocket extends EventEmitter {
  sent: any[] = [];
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.emit('close');
  }
  receive(message: object) {
    this.emit('message', Buffer.from(JSON.stringify(message)));
  }
}

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const session = { callSessionId: 'cs-1', investigationId: 'inv-1', twilioCallSid: 'CA1', activeCharacter: HOST };

class ScriptedHandler implements TurnHandler {
  gate: Promise<void> = Promise.resolve();
  seen: TurnContext[] = [];
  async *handle(ctx: TurnContext): AsyncIterable<TurnEvent> {
    this.seen.push(ctx);
    yield { type: 'text', text: `You said ${ctx.utterance}. ` };
    await this.gate;
    if (ctx.signal.aborted) return;
    yield { type: 'text', text: 'Next sentence.' };
  }
}

const deps = (store: MemoryVoiceStore, handler: TurnHandler, extra: Partial<RelayDeps> = {}): RelayDeps => ({
  store,
  handler,
  log: silentLog,
  switchMode: 'config',
  callLimitMs: 60_000,
  msPerWord: 0,
  ...extra,
});

test('streams text tokens for a final prompt and ends the talk cycle with last=true', async () => {
  const socket = new FakeSocket();
  const store = new MemoryVoiceStore();
  handleRelaySession(socket, session, deps(store, new ScriptedHandler()));

  socket.receive({ type: 'setup', sessionId: 'VX1', callSid: 'CA1' });
  socket.receive({ type: 'prompt', voicePrompt: 'hello', last: true });
  await tick();

  assert.deepEqual(socket.sent, [
    { type: 'text', token: 'You said hello. ', last: false },
    { type: 'text', token: 'Next sentence.', last: false },
    { type: 'text', token: '', last: true },
  ]);
  assert.deepEqual(store.turns.map((t) => t.speaker), ['player', 'character']);
  assert.equal(store.turns[1].content, 'You said hello. Next sentence.');
  assert.equal(store.turns[1].investigationId, 'inv-1');
  socket.close();
});

test('ignores partial prompts and unparseable messages', async () => {
  const socket = new FakeSocket();
  handleRelaySession(socket, session, deps(new MemoryVoiceStore(), new ScriptedHandler()));
  socket.receive({ type: 'prompt', voicePrompt: 'hel', last: false });
  socket.emit('message', Buffer.from('garbage'));
  await tick();
  assert.equal(socket.sent.length, 0);
  socket.close();
});

test('an interrupt stops the reply mid-stream and records what the caller heard', async () => {
  const socket = new FakeSocket();
  const store = new MemoryVoiceStore();
  const handler = new ScriptedHandler();
  let release!: () => void;
  handler.gate = new Promise((r) => (release = r));
  handleRelaySession(socket, session, deps(store, handler));

  socket.receive({ type: 'prompt', voicePrompt: 'hello', last: true });
  await tick();
  socket.receive({ type: 'interrupt', utteranceUntilInterrupt: 'You said', durationUntilInterruptMs: 300 });
  release();
  await tick();

  assert.deepEqual(socket.sent, [{ type: 'text', token: 'You said hello. ', last: false }]);
  assert.equal(store.turns.at(-1)!.content, 'You said');
  assert.equal(store.turns.at(-1)!.interrupted, true);
  socket.close();
});

test('a handler failure becomes a short spoken apology, not a dropped call', async () => {
  const socket = new FakeSocket();
  const failing: TurnHandler = {
    async *handle() {
      throw new Error('LLM down');
    },
  };
  handleRelaySession(socket, session, deps(new MemoryVoiceStore(), failing));
  socket.receive({ type: 'prompt', voicePrompt: 'hello', last: true });
  await tick();
  assert.equal(socket.sent.length, 1);
  assert.equal(socket.sent[0].last, true);
  assert.match(socket.sent[0].token, /say that again/);
  socket.close();
});

const switching: TurnHandler = {
  async *handle() {
    yield { type: 'text', text: 'Putting you through.' };
    yield { type: 'switch', character: SUSPECT };
    yield { type: 'text', text: 'Margaret here.' };
  },
};

test('a switch changes the voice in the session and files each line under its speaker', async () => {
  const socket = new FakeSocket();
  const store = new MemoryVoiceStore();
  handleRelaySession(socket, session, deps(store, switching));
  socket.receive({ type: 'prompt', voicePrompt: 'margaret please', last: true });
  await tick();

  assert.deepEqual(socket.sent.map((m) => m.type), ['text', 'config', 'text', 'text']);
  assert.equal(socket.sent[1].language.voice, SUSPECT.voice.voice);
  assert.deepEqual(
    store.turns.map((t) => [t.speaker, t.characterId, t.content]),
    [
      ['player', HOST.id, 'margaret please'],
      ['character', HOST.id, 'Putting you through.'],
      ['character', SUSPECT.id, 'Margaret here.'],
    ],
  );
  socket.close();
});

test('in handoff mode a switch ends the session with the next character', async () => {
  const socket = new FakeSocket();
  handleRelaySession(socket, session, deps(new MemoryVoiceStore(), switching, { switchMode: 'handoff' }));
  socket.receive({ type: 'prompt', voicePrompt: 'margaret please', last: true });
  await tick();
  const end = socket.sent.find((m) => m.type === 'end');
  assert.deepEqual(JSON.parse(end.handoffData), { nextCharacterId: SUSPECT.id });
  socket.close();
});

test('a hangup event ends the session after the goodbye is spoken', async () => {
  const socket = new FakeSocket();
  const bye: TurnHandler = {
    async *handle() {
      yield { type: 'text', text: 'Goodbye, detective.' };
      yield { type: 'hangup' };
    },
  };
  handleRelaySession(socket, session, deps(new MemoryVoiceStore(), bye, { msPerWord: 0 }));
  socket.receive({ type: 'prompt', voicePrompt: 'bye', last: true });
  await tick(1100);
  assert.deepEqual(socket.sent.at(-1), { type: 'end' });
  socket.close();
});

test('the call time limit ends the call politely', async () => {
  const socket = new FakeSocket();
  const store = new MemoryVoiceStore();
  handleRelaySession(socket, session, deps(store, new ScriptedHandler(), { callLimitMs: 10 }));
  await tick(1100);
  assert.deepEqual(socket.sent[0], { type: 'text', token: TIME_UP_LINE, last: true });
  assert.deepEqual(socket.sent.at(-1), { type: 'end' });
  socket.close();
});

test('the last reply is passed back for "say that again"', async () => {
  const socket = new FakeSocket();
  const handler = new ScriptedHandler();
  handleRelaySession(socket, session, deps(new MemoryVoiceStore(), handler));
  socket.receive({ type: 'prompt', voicePrompt: 'one', last: true });
  await tick();
  socket.receive({ type: 'prompt', voicePrompt: 'two', last: true });
  await tick();
  assert.equal(handler.seen[1].lastReply, 'You said one. Next sentence.');
  socket.close();
});
