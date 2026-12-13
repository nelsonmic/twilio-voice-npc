import { test } from 'vitest';
import assert from 'node:assert/strict';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { VOICE_PATHS } from '../src/modules/voice/voice-paths.js';
import { createTestApp, MemoryVoiceStore, SUSPECT, TEST_AUTH_TOKEN, TEST_ENV } from './helpers.js';

async function setup(opts: { store?: MemoryVoiceStore } = {}) {
  const store = opts.store ?? new MemoryVoiceStore();
  const app = await createTestApp({ store });
  const fastify = app.getHttpAdapter().getInstance();
  const post = (path: string, params: Record<string, string>, sign = true) =>
    fastify.inject({
      method: 'POST',
      url: path,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        ...(sign ? { 'x-twilio-signature': signTwilioRequest(TEST_AUTH_TOKEN, `https://${TEST_ENV.PUBLIC_HOST}${path}`, params) } : {}),
      },
      payload: new URLSearchParams(params).toString(),
    });
  return { app, fastify, store, post };
}

test('incoming webhook rejects unsigned and wrongly signed requests', async () => {
  const store = new MemoryVoiceStore();
  let handlerRan = false;
  const startCall = store.startCall.bind(store);
  store.startCall = async (input) => {
    handlerRan = true;
    return startCall(input);
  };
  const { app, fastify, post } = await setup({ store });
  assert.equal((await post(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' }, false)).statusCode, 403);
  const forged = await fastify.inject({
    method: 'POST',
    url: VOICE_PATHS.incoming,
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': 'bogus' },
    payload: 'CallSid=CA1&From=%2B14155552671',
  });
  assert.equal(forged.statusCode, 403);
  assert.equal(handlerRan, false, 'the handler must not run without a valid signature');
  await app.close();
});

test('incoming webhook connects the caller to Conversation Relay in the host voice', async () => {
  const { app, post } = await setup();
  const res = await post(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'] as string, /text\/xml/);
  assert.match(res.body, /<ConversationRelay [^>]*url="wss:\/\/game\.example\.test\/api\/twilio\/conversation-relay\?token=tok-CA1"/);
  assert.match(res.body, /voice="en-GB-Chirp3-HD-Kore"/);
  assert.match(res.body, /welcomeGreeting="[^"]*Margaret, his wife/);
  assert.match(res.body, /action="https:\/\/game\.example\.test\/api\/twilio\/voice\/connect-action"/);
  await app.close();
});

test('a second simultaneous call from the same player is turned away politely', async () => {
  const { app, post } = await setup();
  await post(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' });
  const second = await post(VOICE_PATHS.incoming, { CallSid: 'CA2', From: '+14155552671' });
  assert.match(second.body, /<Say>Your investigation is already open on another call\./);
  assert.match(second.body, /<Hangup\/>/);
  await app.close();
});

test('status callback releases the lock so the player can call again', async () => {
  const { app, store, post } = await setup();
  await post(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' });
  const status = await post(VOICE_PATHS.status, { CallSid: 'CA1', CallStatus: 'completed' });
  assert.equal(status.statusCode, 204);
  assert.deepEqual(store.ended, ['CA1']);
  const again = await post(VOICE_PATHS.incoming, { CallSid: 'CA3', From: '+14155552671' });
  assert.match(again.body, /<ConversationRelay /);
  await app.close();
});

test('connect-action handoff reconnects in the next character voice; unknown characters hang up', async () => {
  const { app, post } = await setup();
  await post(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' });

  const handoff = await post(VOICE_PATHS.connectAction, {
    CallSid: 'CA1',
    CallStatus: 'in-progress',
    SessionStatus: 'ended',
    HandoffData: JSON.stringify({ nextCharacterId: SUSPECT.id }),
  });
  assert.match(handoff.body, /voice="en-GB-Chirp3-HD-Aoede"/);
  assert.match(handoff.body, /token=tok1-CA1/);

  const refused = await post(VOICE_PATHS.connectAction, {
    CallSid: 'CA1',
    CallStatus: 'in-progress',
    SessionStatus: 'ended',
    HandoffData: JSON.stringify({ nextCharacterId: 'made-up' }),
  });
  assert.match(refused.body, /<Hangup\/>/);
  await app.close();
});

test('no published story: caller hears a short message instead of silence', async () => {
  const { app, store, post } = await setup();
  store.storyPublished = false;
  const res = await post(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' });
  assert.match(res.body, /case files are not ready/);
  await app.close();
});

test('health answers ok while the store answers its ping', async () => {
  const { app, fastify } = await setup();
  const res = await fastify.inject({ method: 'GET', url: '/health' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { ok: true });
  await app.close();
});

