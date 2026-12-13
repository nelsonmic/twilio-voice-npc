import { afterEach, describe, expect, it } from 'vitest';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { MissingBodySchemaError, ZodValidationPipe } from '../src/infrastructure/http/zod-validation.pipe.js';
import { VOICE_PATHS } from '../src/modules/voice/voice-paths.js';
import { captureLogs, createTestApp, MemoryVoiceStore, TEST_AUTH_TOKEN, TEST_ENV } from './helpers.js';

// nestjs-pino keeps one root logger per process, made by the first app: every app in this file
// shares one capture stream at info level.
const logs = captureLogs();
let close: (() => Promise<void>) | null = null;
afterEach(async () => {
  await close?.();
  close = null;
});

async function setup(opts: { env?: Record<string, string | undefined>; store?: MemoryVoiceStore } = {}) {
  const app = await createTestApp({ store: opts.store ?? new MemoryVoiceStore(), env: { LOG_LEVEL: 'info', ...opts.env }, logStream: logs.stream });
  close = () => app.close();
  const fastify = app.getHttpAdapter().getInstance();
  const api = (method: 'GET' | 'POST', url: string, opts: { token?: string; body?: unknown; raw?: string } = {}) =>
    fastify.inject({
      method,
      url,
      headers: {
        ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
        ...(opts.raw !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(opts.raw !== undefined ? { payload: opts.raw } : opts.body !== undefined ? { payload: opts.body as object } : {}),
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
  const login = async () => (await api('POST', '/api/access/case-code', { body: { code: 'K7MQ2P' } })).json().token as string;
  return { api, twilio, login };
}

describe('security headers (helmet)', () => {
  it('sets them on every response, JSON and TwiML alike', async () => {
    const { api, twilio } = await setup();
    for (const res of [await api('GET', '/health'), await twilio(VOICE_PATHS.status, { CallSid: 'CA1', CallStatus: 'ringing' })]) {
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['strict-transport-security']).toMatch(/max-age=/);
      expect(res.headers['content-security-policy']).toContain("default-src 'none'");
      expect(res.headers['x-powered-by']).toBeUndefined();
    }
  });
});

describe('HTTP rate limit', () => {
  it('refuses a caller past the budget with 429, Retry-After and the error format', async () => {
    const { api } = await setup({ env: { RATE_HTTP_REQUESTS_PER_MINUTE: '3' } });
    for (let i = 0; i < 3; i++) expect((await api('GET', '/api/story')).statusCode).toBe(200);
    const refused = await api('GET', '/api/story');
    expect(refused.statusCode).toBe(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    expect(refused.json()).toEqual({ statusCode: 429, error: 'too_many_requests', message: 'too many requests, try again in a minute' });
  });

  it('counts each case token on its own, so players behind the website server do not share one budget', async () => {
    const { api, login } = await setup({ env: { RATE_HTTP_REQUESTS_PER_MINUTE: '3' } });
    const token = await login(); // 1 request from the shared address
    for (let i = 0; i < 3; i++) expect((await api('GET', '/api/case', { token })).statusCode).toBe(200);
    expect((await api('GET', '/api/case', { token })).statusCode).toBe(429);
    expect((await api('GET', '/api/case', { token: 'someone-else' })).statusCode).toBe(401);
    expect((await api('GET', '/api/story')).statusCode).toBe(200); // the address still has budget left
  });

  it('never limits health checks or signed Twilio webhooks', async () => {
    const { api, twilio } = await setup({ env: { RATE_HTTP_REQUESTS_PER_MINUTE: '1' } });
    for (let i = 0; i < 4; i++) expect((await api('GET', '/health')).statusCode).toBe(200);
    for (let i = 0; i < 4; i++) expect((await twilio(VOICE_PATHS.status, { CallSid: `CA${i}`, CallStatus: 'ringing' })).statusCode).toBe(204);
  });
});

describe('zod validation', () => {
  it('answers a bad body with 400, the field and zod code, and never the value sent', async () => {
    const { api } = await setup();
    const res = await api('POST', '/api/access/case-code', { body: { code: 12345 } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ statusCode: 400, error: 'bad_request', message: 'invalid request', issues: [{ path: 'code', code: 'invalid_type' }] });
    expect(res.body).not.toContain('12345');
  });

  it('applies schema defaults, so the route gets clean input', async () => {
    const { api, login } = await setup();
    const token = await login();
    const res = await api('POST', '/api/case/accusation', { token, body: { culprit: 'x', motive: 'y', method: 'z', time: 't' } });
    // evidence, contradictions and explanation default to empty, so the body passes the schema;
    // the service then judges the keys themselves (unknown here), with its own message.
    expect(res.json().issues).toBeUndefined();
    expect(res.json().message).not.toBe('invalid request');
  });

  it('refuses a route that reads a body without declaring a zod DTO', () => {
    const pipe = new ZodValidationPipe();
    expect(() => pipe.transform({ a: 1 }, { type: 'body', metatype: Object })).toThrow(MissingBodySchemaError);
    expect(pipe.transform('abc', { type: 'param', metatype: String })).toBe('abc');
  });
});

describe('error format', () => {
  it('gives unknown routes and broken JSON the same shape', async () => {
    const { api } = await setup();
    const missing = await api('GET', '/api/nope');
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toMatchObject({ statusCode: 404, error: 'not_found' });

    const broken = await api('POST', '/api/access/case-code', { raw: '{"code": ' });
    expect(broken.statusCode).toBe(400);
    expect(broken.json()).toMatchObject({ statusCode: 400, error: 'bad_request' });
    expect(broken.body).not.toContain('{"code": ');
  });

  it('hides an unexpected error behind a plain 500 and logs it', async () => {
    class BrokenStore extends MemoryVoiceStore {
      override async published(): Promise<never> {
        throw new Error('connection to db-internal-7 lost');
      }
    }
    const { api } = await setup({ store: new BrokenStore() });
    const res = await api('GET', '/api/story');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ statusCode: 500, error: 'internal_error', message: 'Something went wrong on our side. Please try again.' });
    expect(res.body).not.toContain('db-internal');
    await new Promise((r) => setTimeout(r, 20)); // pino writes after the reply is sent
    expect(logs.lines.some((line) => line.includes('request failed') && line.includes('db-internal-7'))).toBe(true);
  });

  it('keeps the Twilio filter on webhook routes (a voice reply, not JSON)', async () => {
    const { twilio } = await setup({ env: { PUBLIC_HOST: undefined } });
    const res = await twilio(VOICE_PATHS.incoming, { CallSid: 'CA9', From: '+14155550100' });
    expect(res.headers['content-type']).toMatch(/xml/);
  });
});
