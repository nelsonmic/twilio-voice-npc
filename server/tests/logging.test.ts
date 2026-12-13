import { beforeEach, test } from 'vitest';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { VOICE_PATHS } from '../src/modules/voice/voice-paths.js';
import { captureLogs, createTestApp, MemoryVoiceStore, TEST_AUTH_TOKEN, TEST_ENV } from './helpers.js';

// nestjs-pino keeps one root logger per process, made by the first app. Vitest runs each test
// file in its own process, so every app in this file shares one capture stream at info level.
const logs = captureLogs();
const env = { LOG_LEVEL: 'info' };
beforeEach(() => {
  logs.lines.length = 0;
});

const signed = (path: string, params: Record<string, string>) => ({
  'content-type': 'application/x-www-form-urlencoded',
  'x-twilio-signature': signTwilioRequest(TEST_AUTH_TOKEN, `https://${TEST_ENV.PUBLIC_HOST}${path}`, params),
});

test('request logs carry no body, no signature and no query string', async () => {
  const app = await createTestApp({ env, logStream: logs.stream });
  const fastify = app.getHttpAdapter().getInstance();
  const params = { CallSid: 'CA1', From: '+14155552671' };
  const ok = await fastify.inject({ method: 'POST', url: VOICE_PATHS.incoming, headers: signed(VOICE_PATHS.incoming, params), payload: new URLSearchParams(params).toString() });
  assert.equal(ok.statusCode, 200);
  await fastify.inject({
    method: 'POST',
    url: `${VOICE_PATHS.incoming}?probe=secret-query`,
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': 'bogus' },
    payload: 'CallSid=CA2&From=%2B14155550000',
  });
  await app.close();
  const all = logs.lines.join('');
  assert.ok(logs.lines.filter((l) => l.includes('request completed')).length >= 2, 'request lines are logged');
  assert.ok(!all.includes('+1415555'), 'no phone number from a body');
  assert.ok(!all.includes('secret-query'), 'no query string');
  assert.ok(!all.toLowerCase().includes('x-twilio-signature'), 'no signature header');
});

test('an error carrying a database URI is logged without the URI', async () => {
  const store = new MemoryVoiceStore();
  store.startCall = async () => {
    throw new Error('connection failed: mongodb://admin:hunter2@db.example.com:27017/prod');
  };
  const app = await createTestApp({ env, store, logStream: logs.stream });
  const params = { CallSid: 'CA1', From: '+14155552671' };
  const res = await app.getHttpAdapter().getInstance().inject({ method: 'POST', url: VOICE_PATHS.incoming, headers: signed(VOICE_PATHS.incoming, params), payload: new URLSearchParams(params).toString() });
  await app.close();
  assert.equal(res.statusCode, 500);
  assert.ok(!res.body.includes('mongodb'), 'the 500 body is generic');
  const all = logs.lines.join('');
  assert.ok(all.includes('connection failed'), 'the error itself is logged');
  assert.ok(!all.includes('hunter2') && !all.includes('db.example.com'), 'the URI is not');
});

test('a relay session logs no token, and the ws adapter logs no error for Twilio messages', async () => {
  const store = new MemoryVoiceStore();
  const app = await createTestApp({ env, store, logStream: logs.stream });
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  const start = await store.startCall({ callSid: 'CA1', from: '+14155552671' });
  const token = (start as { relayToken: string }).relayToken;
  const query = `?token=${token}`;
  const ws = new WebSocket(`ws://127.0.0.1:${port}${VOICE_PATHS.relay}${query}`, {
    headers: { 'x-twilio-signature': signTwilioRequest(TEST_AUTH_TOKEN, `wss://${TEST_ENV.PUBLIC_HOST}${VOICE_PATHS.relay}${query}`, {}) },
  });
  const done = new Promise<void>((resolve) =>
    ws.on('message', (raw) => {
      if (JSON.parse(raw.toString()).last) resolve();
    }),
  );
  await new Promise((r) => ws.once('open', r));
  ws.send(JSON.stringify({ type: 'setup', sessionId: 'VX1', callSid: 'CA1' }));
  ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'hello', lang: 'en-US', last: true }));
  await done;
  ws.close();
  await new Promise((r) => setTimeout(r, 20));
  await app.close();
  const all = logs.lines.join('');
  assert.ok(all.includes('reply sent'), 'the session logged');
  assert.ok(!all.includes(token), 'the relay token never reaches the log');
  assert.ok(!logs.lines.some((l) => JSON.parse(l).level >= 50), 'no error lines');
});
