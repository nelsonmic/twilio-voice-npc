import { describe, test } from 'vitest';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import WebSocket from 'ws';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { MAX_EARLY_MESSAGES } from '../src/modules/voice/relay.gateway.js';
import { VOICE_PATHS } from '../src/modules/voice/voice-paths.js';
import { createTestApp, MemoryVoiceStore, TEST_AUTH_TOKEN, TEST_ENV } from './helpers.js';

const publicRelayUrl = (query: string) => `wss://${TEST_ENV.PUBLIC_HOST}${VOICE_PATHS.relay}${query}`;

async function listening(opts: Parameters<typeof createTestApp>[0] = {}) {
  const app = await createTestApp(opts);
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, port };
}

/** Opens a relay socket the way Twilio does; `sign: false` sends a forged signature. */
function connect(port: number, query: string, sign = true) {
  const signature = sign ? signTwilioRequest(TEST_AUTH_TOKEN, publicRelayUrl(query), {}) : 'bogus';
  return new WebSocket(`ws://127.0.0.1:${port}${VOICE_PATHS.relay}${query}`, { headers: { 'x-twilio-signature': signature } });
}

const closed = (ws: WebSocket) =>
  new Promise<{ code: number; reason: string }>((resolve) => ws.once('close', (code, reason) => resolve({ code, reason: reason.toString() })));

const opened = (ws: WebSocket) => new Promise<void>((resolve, reject) => {
  ws.once('open', () => resolve());
  ws.once('error', reject);
});

/** Collects text tokens until the reply's last token. */
const reply = (ws: WebSocket) =>
  new Promise<string>((resolve) => {
    let text = '';
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type !== 'text') return;
      text += msg.token;
      if (msg.last) resolve(text);
    });
  });

/** Starts a call through the store so a relay token exists, as the incoming webhook would. */
async function startCall(store: MemoryVoiceStore, callSid = 'CA1') {
  const result = await store.startCall({ callSid, from: '+14155552671' });
  assert.equal(result.kind, 'ok');
  return (result as { relayToken: string }).relayToken;
}

describe('relay gateway', () => {
  let app: NestFastifyApplication;

  test('runs the session, including setup and a prompt sent the instant the socket opens', async () => {
    const store = new MemoryVoiceStore();
    const ctx = await listening({ store });
    app = ctx.app;
    const token = await startCall(store);
    const ws = connect(ctx.port, `?token=${token}`);
    const answer = reply(ws);
    await opened(ws);
    // No await between open and these sends: they arrive while the token lookup may still run.
    ws.send(JSON.stringify({ type: 'setup', sessionId: 'VX1', callSid: 'CA1' }));
    ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'Who found the body?', lang: 'en-US', last: true }));
    assert.match(await answer, /Margaret/, 'the host answers through the orchestrator and the mock LLM');
    ws.close();
    await closed(ws);
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(store.turns.map((t) => t.speaker), ['player', 'character']);
    await app.close();
  });

  test('a bad signature closes with 1008 invalid signature and stores nothing', async () => {
    const store = new MemoryVoiceStore();
    let looked = false;
    store.findRelaySession = async () => {
      looked = true;
      return null;
    };
    const ctx = await listening({ store });
    app = ctx.app;
    const ws = connect(ctx.port, '?token=tok-CA1', false);
    assert.deepEqual(await closed(ws), { code: 1008, reason: 'invalid signature' });
    assert.equal(looked, false);
    assert.deepEqual(store.turns, []);
    await app.close();
  });

  test('a missing or unknown token closes with 1008 unknown session', async () => {
    const store = new MemoryVoiceStore();
    const ctx = await listening({ store });
    app = ctx.app;
    assert.deepEqual(await closed(connect(ctx.port, '')), { code: 1008, reason: 'unknown session' });
    assert.deepEqual(await closed(connect(ctx.port, '?token=made-up')), { code: 1008, reason: 'unknown session' });
    assert.deepEqual(store.turns, []);
    await app.close();
  });

  test('a store failure during the check closes with 1011, and the next connection still works', async () => {
    const store = new MemoryVoiceStore();
    const findRelaySession = store.findRelaySession.bind(store);
    let fail = true;
    store.findRelaySession = async (token) => {
      if (fail) throw new Error('database is down');
      return findRelaySession(token);
    };
    const ctx = await listening({ store });
    app = ctx.app;
    const token = await startCall(store);
    assert.deepEqual(await closed(connect(ctx.port, `?token=${token}`)), { code: 1011, reason: 'server error' });

    fail = false;
    const ws = connect(ctx.port, `?token=${token}`);
    const answer = reply(ws);
    await opened(ws);
    ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'hello', lang: 'en-US', last: true }));
    assert.match(await answer, /\w/);
    ws.close();
    await app.close();
  });

  test(`more than ${MAX_EARLY_MESSAGES} messages before the check finishes closes with 1008 too many messages`, async () => {
    const store = new MemoryVoiceStore();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const findRelaySession = store.findRelaySession.bind(store);
    store.findRelaySession = async (token) => {
      await gate;
      return findRelaySession(token);
    };
    const ctx = await listening({ store });
    app = ctx.app;
    const token = await startCall(store);
    const ws = connect(ctx.port, `?token=${token}`);
    const result = closed(ws);
    await opened(ws);
    for (let i = 0; i <= MAX_EARLY_MESSAGES; i++) ws.send(JSON.stringify({ type: 'prompt', voicePrompt: `p${i}`, last: true }));
    assert.deepEqual(await result, { code: 1008, reason: 'too many messages' });
    release();
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(store.turns, [], 'nothing buffered is processed after the close');
    await app.close();
  });

  test('shutdown closes a live relay socket with 1001 and app.close() resolves', async () => {
    const store = new MemoryVoiceStore();
    const ctx = await listening({ store });
    const token = await startCall(store);
    const ws = connect(ctx.port, `?token=${token}`);
    await opened(ws);
    const result = closed(ws);
    await ctx.app.close();
    assert.equal((await result).code, 1001);
  });
});
