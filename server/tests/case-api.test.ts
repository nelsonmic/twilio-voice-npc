import { afterEach, describe, expect, it } from 'vitest';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { VOICE_PATHS } from '../src/modules/voice/voice-paths.js';
import { createTestApp, MemoryVoiceStore, STORY_TRUTH, TEST_AUTH_TOKEN, TEST_ENV } from './helpers.js';

let close: (() => Promise<void>) | null = null;
afterEach(async () => {
  await close?.();
  close = null;
});

async function setup(env: Record<string, string | undefined> = {}) {
  const store = new MemoryVoiceStore();
  const app = await createTestApp({ store, env });
  close = () => app.close();
  const fastify = app.getHttpAdapter().getInstance();
  const api = (method: 'GET' | 'POST', url: string, opts: { token?: string; body?: unknown; ip?: string } = {}) =>
    fastify.inject({
      method,
      url,
      headers: { ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...(opts.ip ? { 'x-forwarded-for': opts.ip } : {}) },
      ...(opts.body !== undefined ? { payload: opts.body as object } : {}),
    });
  const twilio = (path: string, params: Record<string, string>) =>
    fastify.inject({
      method: 'POST',
      url: path,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-twilio-signature': signTwilioRequest(TEST_AUTH_TOKEN, `https://${TEST_ENV.PUBLIC_HOST}${path}`, params),
      },
      payload: new URLSearchParams(params).toString(),
    });
  const login = async () => (await api('POST', '/api/access/case-code', { body: { code: 'k7m-q2p' } })).json().token as string;
  return { app, store, api, twilio, login };
}

const RIGHT = {
  culprit: 'daniel-reyes',
  motive: 'hide-fraud',
  method: 'digoxin-decanter',
  time: 't2150',
  evidence: STORY_TRUTH.keyEvidence,
  contradictions: ['c-daniel-seen', 'c-daniel-study'],
  explanation: 'He poisoned the decanter before Victor locked the door.',
};

describe('story preview', () => {
  it('shows the untouched board and suspects without any clue text', async () => {
    const { api } = await setup();
    const res = await api('GET', '/api/story');
    expect(res.statusCode).toBe(200);
    const preview = res.json();
    expect(preview.suspects.map((s: { slug: string }) => s.slug)).toEqual(['margaret-crane', 'daniel-reyes', 'elise-moreau']);
    expect(preview.house.rooms.find((r: { key: string }) => r.key === 'bathroom').hidden).toBe(1);
    expect(preview.story).toMatchObject({ victimName: 'Victor Crane', victimAge: 64 });
    expect(preview.story.background.length).toBeGreaterThan(0);
    for (const secret of ['digoxin', 'Halden', 'audit', STORY_TRUTH.solution.slice(0, 30)]) expect(res.body).not.toContain(secret);
  });
});

describe('case access', () => {
  it('trades a case code (any spacing or case) for a token, and refuses a wrong one', async () => {
    const { api } = await setup();
    const ok = await api('POST', '/api/access/case-code', { body: { code: 'k7m q2p' } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ investigationId: 'inv-1' });
    expect(ok.headers['cache-control']).toBe('no-store');
    expect((await api('POST', '/api/access/case-code', { body: { code: 'AAAAAA' } })).statusCode).toBe(404);
    expect((await api('POST', '/api/access/case-code', { body: {} })).statusCode).toBe(400);
  });

  it('closes the case file on the website once the player starts over', async () => {
    const { api, store, login } = await setup();
    const token = await login();
    await store.abandon('inv-1');
    expect((await api('POST', '/api/access/case-code', { body: { code: 'K7MQ2P' } })).statusCode).toBe(404);
    expect((await api('GET', '/api/case', { token })).statusCode).toBe(401);
  });

  it('rate limits case code guesses per address', async () => {
    const { api } = await setup({ RATE_CASE_CODE_ATTEMPTS_PER_HOUR: '2' });
    for (let i = 0; i < 2; i++) expect((await api('POST', '/api/access/case-code', { body: { code: 'AAAAAA' }, ip: '203.0.113.9' })).statusCode).toBe(404);
    expect((await api('POST', '/api/access/case-code', { body: { code: 'K7MQ2P' }, ip: '203.0.113.9' })).statusCode).toBe(429);
    expect((await api('POST', '/api/access/case-code', { body: { code: 'K7MQ2P' }, ip: '203.0.113.10' })).statusCode).toBe(200);
  });

  it('refuses the case routes without a valid token', async () => {
    const { api } = await setup();
    expect((await api('GET', '/api/case')).statusCode).toBe(401);
    expect((await api('GET', '/api/case', { token: 'nope' })).statusCode).toBe(401);
  });

  it('gives the token and the case file the investigation expiry', async () => {
    const { api, store } = await setup({ LIMIT_INVESTIGATION_DAYS: '3' });
    const expected = new Date(store.invStartedAt.getTime() + 3 * 86_400_000).toISOString();
    const granted = (await api('POST', '/api/access/case-code', { body: { code: 'K7MQ2P' } })).json();
    expect(granted.accessExpiresAt).toBe(expected);
    expect((await api('GET', '/api/case', { token: granted.token })).json().accessExpiresAt).toBe(expected);
  });

  it('stops the token and the case code when the investigation expires', async () => {
    const { app, api, store, login } = await setup({ LIMIT_INVESTIGATION_DAYS: '2' });
    const token = await login();
    const expiry = store.invStartedAt.getTime() + 2 * 86_400_000;
    app.deps.clock.time = new Date(expiry - 1000);
    expect((await api('GET', '/api/case', { token })).statusCode).toBe(200);
    app.deps.clock.time = new Date(expiry);
    expect((await api('GET', '/api/case', { token })).statusCode).toBe(401);
    expect((await api('GET', '/api/case/calls', { token })).statusCode).toBe(401);
    // An expired code answers exactly like an unknown one.
    const expired = await api('POST', '/api/access/case-code', { body: { code: 'K7MQ2P' } });
    expect(expired.statusCode).toBe(404);
    expect(expired.json().message).toBe((await api('POST', '/api/access/case-code', { body: { code: 'AAAAAA' } })).json().message);
  });
});

describe('case file', () => {
  it('shows the briefing and redacts what is not found, never the truth', async () => {
    const { api, login } = await setup();
    const res = await api('GET', '/api/case', { token: await login() });
    expect(res.statusCode).toBe(200);
    const view = res.json();
    expect(view.caseCode).toBe('K7MQ2P');
    expect(view.result).toBeNull();
    expect(view.evidence.filter((e: { status: string }) => e.status === 'unknown').length).toBeGreaterThan(0);
    const raw = res.body;
    for (const secret of [STORY_TRUTH.solution.slice(0, 40), 'isLie', 'canonicalMeaning', 'secrets', 'Halden']) expect(raw).not.toContain(secret);
  });

  it('shows found evidence with who it came from, plus call history and transcripts', async () => {
    const { api, login, store } = await setup();
    await store.startCall({ callSid: 'CA1', from: '+14155552671' });
    await store.recordTurn({ callSessionId: 'cs-CA1', investigationId: 'inv-1', characterId: 'char-margaret-crane', speaker: 'player', content: 'Medication?' });
    await store.recordTurn({ callSessionId: 'cs-CA1', investigationId: 'inv-1', characterId: 'char-margaret-crane', speaker: 'character', content: 'His digoxin, yes.' });
    await store.addDiscoveries({ callSessionId: 'cs-CA1', characterSlug: 'margaret-crane', keys: ['pills'] });
    const token = await login();

    const view = (await api('GET', '/api/case', { token })).json();
    const pills = view.evidence.find((e: { key: string }) => e.key === 'pills');
    expect(pills.found).toMatchObject({ by: 'Margaret', callNumber: 1 });
    expect(view.suspects.find((s: { slug: string }) => s.slug === 'margaret-crane').spokenTo).toBe(true);

    const calls = (await api('GET', '/api/case/calls', { token })).json();
    expect(calls).toHaveLength(1);
    expect(calls[0].charactersSpokenTo).toEqual(['Margaret']);
    const transcript = (await api('GET', `/api/case/calls/${calls[0].id}`, { token })).json();
    expect(transcript.lines.map((l: { name: string }) => l.name)).toEqual(['You', 'Margaret Crane']);
    expect((await api('GET', '/api/case/calls/cs-other', { token })).statusCode).toBe(404);
  });
});

describe('accusation', () => {
  it('needs the evidence to have been found, then scores once and reveals the truth', async () => {
    const { api, login, store } = await setup();
    const token = await login();
    expect((await api('POST', '/api/case/accusation', { token, body: RIGHT })).statusCode).toBe(400);

    store.inv.discovered.push(...STORY_TRUTH.keyEvidence, 'm-alibi', 'd-alibi', 'd-study', 'c-daniel-seen', 'c-daniel-study');
    const res = await api('POST', '/api/case/accusation', { token, body: RIGHT });
    expect(res.statusCode).toBe(201);
    const result = res.json();
    expect(result).toMatchObject({ score: 100, isCorrect: true, maxScore: 100 });
    expect(result.truth.culprit).toBe('Daniel Reyes');
    expect(store.inv.status).toBe('completed');

    expect((await api('POST', '/api/case/accusation', { token, body: RIGHT })).statusCode).toBe(409);
    const view = (await api('GET', '/api/case', { token })).json();
    expect(view.result.score).toBe(100);
    expect(view.accusation).toBeNull();
  });

  it('rejects unknown options', async () => {
    const { api, login } = await setup();
    const res = await api('POST', '/api/case/accusation', { token: await login(), body: { ...RIGHT, evidence: [], contradictions: [], culprit: 'the-butler' } });
    expect(res.statusCode).toBe(400);
  });
});

describe('call guards and the texted link', () => {
  it('turns calls away once the daily minutes cap is used', async () => {
    const { twilio, app } = await setup({ CAP_DAILY_CALL_MINUTES: '1' });
    await app.deps.usage.add({ callSeconds: 60 }, app.deps.clock.now());
    const res = await twilio(VOICE_PATHS.incoming, { CallSid: 'CA9', From: '+14155552671' });
    expect(res.body).toMatch(/closed for today/);
    expect(res.body).not.toMatch(/ConversationRelay/);
  });

  it('limits calls per number per hour', async () => {
    const { twilio, store } = await setup({ RATE_CALLS_PER_NUMBER_PER_HOUR: '1' });
    expect((await twilio(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' })).body).toMatch(/ConversationRelay/);
    await store.endCall({ callSid: 'CA1', status: 'ended' });
    expect((await twilio(VOICE_PATHS.incoming, { CallSid: 'CA2', From: '+14155552671' })).body).toMatch(/take a break/);
  });

  it('reads the case code on a first call, whether or not the number is hidden', async () => {
    for (const From of ['anonymous', '+14155552671']) {
      const { twilio } = await setup();
      const res = await twilio(VOICE_PATHS.incoming, { CallSid: 'CA1', From });
      expect(res.body).toMatch(/case code for the website is K as in Kilo\. 7\. M as in Mike\./);
    }
  });

  it('counts call minutes and texts the case link once after a completed call', async () => {
    const { twilio, app } = await setup({ FEATURE_SMS_CASE_LINK: 'true' });
    expect((await twilio(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' })).body).toMatch(/text you a link/);
    expect((await twilio(VOICE_PATHS.status, { CallSid: 'CA1', CallStatus: 'completed', CallDuration: '95' })).statusCode).toBe(204);
    expect((await app.deps.usage.today(app.deps.clock.now())).callSeconds).toBe(95);
    expect(app.deps.sms.outbox).toHaveLength(1);
    expect(app.deps.sms.outbox[0].to).toBe('+14155552671');
    expect(app.deps.sms.outbox[0].body).toMatch(/http:\/\/localhost:3100\/open\?t=access-/);
    await twilio(VOICE_PATHS.status, { CallSid: 'CA1', CallStatus: 'completed', CallDuration: '95' });
    expect(app.deps.sms.outbox).toHaveLength(1);
  });
});
