import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import type { AddressInfo } from 'node:net';
import { ENV_KEYS, loadEnv, SECRET_KEYS } from '../src/config/env.js';
import { redactPaths, registerSecrets, scrubSecrets } from '../src/infrastructure/logging/scrub.js';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { VOICE_PATHS } from '../src/modules/voice/voice-paths.js';
import { WEB_ENV_KEYS, WEB_SERVER_ENV_KEYS, parseWebEnv, validateWebEnv } from '../../web/src/config/env.js';
import { createTestApp, TEST_AUTH_TOKEN, TEST_ENV, testConfig } from './helpers.js';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const exampleKeys = (file: string) =>
  readFileSync(join(repo, file), 'utf8')
    .split('\n')
    .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
    .map((line) => line.split('=')[0]);

test('server .env.example lists every schema key exactly once', () => {
  const keys = exampleKeys('server/.env.example');
  assert.equal(new Set(keys).size, keys.length, 'a key is listed twice');
  assert.deepEqual([...keys].sort(), [...ENV_KEYS].sort());
});

test('web .env.example lists every schema key exactly once', () => {
  const keys = exampleKeys('web/.env.example');
  assert.equal(new Set(keys).size, keys.length, 'a key is listed twice');
  assert.deepEqual([...keys].sort(), [...WEB_ENV_KEYS, ...WEB_SERVER_ENV_KEYS].sort());
});

test('secrets in .env.example are always empty', () => {
  const text = readFileSync(join(repo, 'server/.env.example'), 'utf8');
  for (const key of SECRET_KEYS.filter((k) => k !== 'MONGODB_URI')) assert.match(text, new RegExp(`^${key}=$`, 'm'));
});

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

test('only the two config modules read the environment', () => {
  const allowed = new Set(['server/src/config/env.ts', 'web/src/config/env.ts']);
  const pattern = /process\.env|process\[['"]env['"]\]|import\.meta\.env|from ['"]dotenv|require\(['"]dotenv/;
  const offenders = [...walk(join(repo, 'server/src')), ...walk(join(repo, 'web/src'))]
    .map((file) => relative(repo, file))
    .filter((file) => !allowed.has(file) && pattern.test(readFileSync(join(repo, file), 'utf8')));
  assert.deepEqual(offenders, []);
  const nextConfig = readFileSync(join(repo, 'web/next.config.ts'), 'utf8');
  assert.doesNotMatch(nextConfig, /process\.env/);
});

test('every secret is a schema key, redacted, and never public', () => {
  for (const key of SECRET_KEYS) {
    assert.ok(ENV_KEYS.includes(key), `${key} is not in the schema`);
    assert.ok(redactPaths.includes(key) && redactPaths.includes(`*.${key}`), `${key} is not redacted`);
    assert.ok(!key.startsWith('NEXT_PUBLIC_'));
  }
  for (const key of WEB_ENV_KEYS) assert.ok(key.startsWith('NEXT_PUBLIC_'));
});

test('loadEnv never throws and reports each state without values', () => {
  const empty = loadEnv({});
  assert.equal(empty.report.TWILIO_AUTH_TOKEN, 'missing');
  assert.equal(empty.report.PORT, 'default');
  assert.equal(empty.env.PORT, 9101);

  const bad = loadEnv({ PORT: 'abc', LOG_LEVEL: 'loud', PUBLIC_HOST: 'https://x.test/', TWILIO_AUTH_TOKEN: '   ' });
  assert.equal(bad.report.PORT, 'invalid (defaulted)');
  assert.equal(bad.report.LOG_LEVEL, 'invalid (defaulted)');
  assert.equal(bad.report.PUBLIC_HOST, 'invalid (unset)');
  assert.equal(bad.env.PUBLIC_HOST, undefined);
  // Whitespace is "not set", so a blank token reports missing; a malformed one is invalid (unset).
  assert.equal(bad.report.TWILIO_AUTH_TOKEN, 'missing');
  const malformed = loadEnv({ TWILIO_AUTH_TOKEN: 'not-a-real-token-value' });
  assert.equal(malformed.report.TWILIO_AUTH_TOKEN, 'invalid (unset)');
  assert.equal(malformed.env.TWILIO_AUTH_TOKEN, undefined);
  const serialized = JSON.stringify(malformed) + JSON.stringify(bad);
  for (const value of ['not-a-real-token-value', 'abc', 'loud', 'https://x.test/']) assert.ok(!serialized.includes(value), `report leaks ${value}`);
});

test('ALLOW_REMOTE_DATABASE accepts exactly true or false', () => {
  const yes = loadEnv({ ALLOW_REMOTE_DATABASE: 'yes' });
  assert.equal(yes.report.ALLOW_REMOTE_DATABASE, 'invalid (defaulted)');
  assert.equal(yes.env.ALLOW_REMOTE_DATABASE, 'false');
  assert.equal(loadEnv({ ALLOW_REMOTE_DATABASE: 'true' }).env.ALLOW_REMOTE_DATABASE, 'true');
});

test('a provider chosen without its key falls back with a warning', () => {
  const config = loadEnv({ LLM_PROVIDER: 'anthropic' });
  assert.ok(config.warnings.some((w) => w.includes('ANTHROPIC_API_KEY')));
});

test('scrubSecrets removes Mongo credentials and live secret values', () => {
  registerSecrets(testConfig({ ANTHROPIC_API_KEY: 'sk-ant-very-secret-key' }).env);
  const out = scrubSecrets('failed mongodb+srv://user:pass@cluster.example.net/db with key sk-ant-very-secret-key');
  assert.ok(!out.includes('user:pass'));
  assert.ok(!out.includes('sk-ant-very-secret-key'));
  registerSecrets(TEST_ENV);
});

test('web env: dev never throws, a production build names what is missing', () => {
  assert.equal(parseWebEnv({}, 'development').apiBaseUrl, 'http://localhost:9101');
  assert.equal(parseWebEnv({}, 'production').apiBaseUrl, undefined);
  assert.equal(parseWebEnv({ NEXT_PUBLIC_GAME_PHONE_NUMBER: 'call me' }).phoneNumber, undefined);
  assert.deepEqual(validateWebEnv({}).sort(), ['NEXT_PUBLIC_API_BASE_URL', 'NEXT_PUBLIC_GAME_PHONE_NUMBER']);
  assert.deepEqual(validateWebEnv({ NEXT_PUBLIC_API_BASE_URL: 'https://api.example.test', NEXT_PUBLIC_GAME_PHONE_NUMBER: '+15005550001' }), []);
});

// Fail closed: a signed looking request with the token unset never runs a handler.
const form = (path: string, params: Record<string, string>) => ({
  method: 'POST' as const,
  url: path,
  headers: {
    'content-type': 'application/x-www-form-urlencoded',
    'x-twilio-signature': signTwilioRequest(TEST_AUTH_TOKEN, `https://${TEST_ENV.PUBLIC_HOST}${path}`, params),
  },
  payload: new URLSearchParams(params).toString(),
});

test('token unset: closed line, hang up, 503', async () => {
  const app = await createTestApp({ env: { TWILIO_AUTH_TOKEN: undefined } });
  const fastify = app.getHttpAdapter().getInstance();
  try {
    const incoming = await fastify.inject(form(VOICE_PATHS.incoming, { CallSid: 'CA1', From: '+14155552671' }));
    assert.equal(incoming.statusCode, 200);
    assert.match(incoming.body, /<Say>The line is closed right now/);
    assert.match(incoming.body, /<Hangup\/>/);
    const action = await fastify.inject(form(VOICE_PATHS.connectAction, { CallSid: 'CA1', CallStatus: 'in-progress' }));
    assert.equal(action.statusCode, 200);
    assert.match(action.body, /<Hangup\/>/);
    assert.doesNotMatch(action.body, /<Say>/);
    const status = await fastify.inject(form(VOICE_PATHS.status, { CallSid: 'CA1', CallStatus: 'completed' }));
    assert.equal(status.statusCode, 503);
    const ready = await fastify.inject({ method: 'GET', url: '/ready' });
    assert.equal(ready.statusCode, 503);
    assert.deepEqual(ready.json(), { ok: false, waiting: ['TWILIO_AUTH_TOKEN'] });
  } finally {
    await app.close();
  }
});

test('database not ready: closed line, hang up, 503, relay 1013, /ready says why', async () => {
  const app = await createTestApp({ ready: false });
  const fastify = app.getHttpAdapter().getInstance();
  try {
    const incoming = await fastify.inject(form(VOICE_PATHS.incoming, { CallSid: 'CA2', From: '+14155552671' }));
    assert.match(incoming.body, /The line is closed right now/);
    const action = await fastify.inject(form(VOICE_PATHS.connectAction, { CallSid: 'CA2', CallStatus: 'in-progress' }));
    assert.match(action.body, /<Hangup\/>/);
    assert.equal((await fastify.inject(form(VOICE_PATHS.status, { CallSid: 'CA2', CallStatus: 'completed' }))).statusCode, 503);
    const ready = await fastify.inject({ method: 'GET', url: '/ready' });
    assert.deepEqual(ready.json(), { ok: false, waiting: ['database'] });
    assert.equal((await fastify.inject({ method: 'GET', url: '/health' })).statusCode, 200);

    await app.listen(0, '127.0.0.1');
    const port = (app.getHttpServer().address() as AddressInfo).port;
    const query = '?token=anything';
    const ws = new WebSocket(`ws://127.0.0.1:${port}${VOICE_PATHS.relay}${query}`, {
      headers: { 'x-twilio-signature': signTwilioRequest(TEST_AUTH_TOKEN, `wss://${TEST_ENV.PUBLIC_HOST}${VOICE_PATHS.relay}${query}`, {}) },
    });
    const [code, reason] = await new Promise<[number, string]>((resolve) => ws.on('close', (c, r) => resolve([c, r.toString()])));
    assert.equal(code, 1013);
    assert.equal(reason, 'not ready');
  } finally {
    await app.close();
  }
});

test('/ready is 200 when everything is in place', async () => {
  const app = await createTestApp();
  try {
    const res = await app.getHttpAdapter().getInstance().inject({ method: 'GET', url: '/ready' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { ok: true, waiting: [] });
  } finally {
    await app.close();
  }
});
