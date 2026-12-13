import { afterEach, describe, expect, it } from 'vitest';
import { clientIp, trustProxyHops } from '../src/infrastructure/http/client-ip.js';
import { playerIp } from '../../web/src/lib/player-ip.js';
import { parseWebServerEnv } from '../../web/src/config/env.js';
import { captureLogs, createTestApp, MemoryVoiceStore } from './helpers.js';

const KEY = 'k'.repeat(40);
const req = (headers: Record<string, string>, ip = '10.0.0.5') => ({ ip, headers });

describe('clientIp (API side)', () => {
  it('believes the player address only with the right key', () => {
    expect(clientIp(req({ 'x-web-key': KEY, 'x-player-ip': '203.0.113.7' }), KEY)).toBe('203.0.113.7');
    expect(clientIp(req({ 'x-web-key': 'wrong'.repeat(8), 'x-player-ip': '203.0.113.7' }), KEY)).toBe('10.0.0.5');
    expect(clientIp(req({ 'x-player-ip': '203.0.113.7' }), KEY)).toBe('10.0.0.5');
    expect(clientIp(req({ 'x-web-key': KEY, 'x-player-ip': '203.0.113.7' }), undefined)).toBe('10.0.0.5');
    expect(clientIp(req({ 'x-web-key': KEY, 'x-player-ip': 'not-an-ip' }), KEY)).toBe('10.0.0.5');
  });

  it('trusts X-Forwarded-For only across the configured number of proxies', () => {
    expect(trustProxyHops(0)('127.0.0.1', 0)).toBe(false);
    expect(trustProxyHops(1)('127.0.0.1', 0)).toBe(true);
    expect(trustProxyHops(1)('198.51.100.1', 1)).toBe(false);
  });
});

describe('playerIp (website side)', () => {
  const h = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });
  it('prefers x-real-ip, else the last x-forwarded-for entry, never one the browser wrote', () => {
    expect(playerIp(h({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1' }))).toBe('203.0.113.7');
    expect(playerIp(h({ 'x-forwarded-for': '6.6.6.6, 203.0.113.8' }))).toBe('203.0.113.8');
    expect(playerIp(h({ 'x-forwarded-for': 'junk' }))).toBeUndefined();
    expect(playerIp(h({}))).toBeUndefined();
  });

  it('ignores a key shorter than 32 characters', () => {
    expect(parseWebServerEnv({ WEB_API_KEY: 'short' }).webApiKey).toBeUndefined();
    expect(parseWebServerEnv({ WEB_API_KEY: ` ${KEY} ` }).webApiKey).toBe(KEY);
  });
});

// nestjs-pino keeps one root logger per process: every app in this file shares one stream.
const logs = captureLogs();
let close: (() => Promise<void>) | null = null;
afterEach(async () => {
  await close?.();
  close = null;
});

async function setup(env: Record<string, string | undefined>) {
  const app = await createTestApp({ store: new MemoryVoiceStore(), env: { LOG_LEVEL: 'info', ...env }, logStream: logs.stream });
  close = () => app.close();
  const fastify = app.getHttpAdapter().getInstance();
  return (headers: Record<string, string>, code = 'AAAAAA') =>
    fastify.inject({ method: 'POST', url: '/api/access/case-code', headers, payload: { code } });
}

describe('case code limit behind the website server', () => {
  it('counts each player the website vouches for on its own', async () => {
    const guess = await setup({ WEB_API_KEY: KEY, RATE_CASE_CODE_ATTEMPTS_PER_HOUR: '2', TRUST_PROXY_HOPS: '0' });
    const from = (ip: string) => ({ 'x-web-key': KEY, 'x-player-ip': ip });
    expect((await guess(from('203.0.113.1'))).statusCode).toBe(404);
    expect((await guess(from('203.0.113.1'))).statusCode).toBe(404);
    expect((await guess(from('203.0.113.1'))).statusCode).toBe(429);
    // Another player on the same website server still gets their tries.
    expect((await guess(from('203.0.113.2'), 'K7MQ2P')).statusCode).toBe(200);
  });

  it('ignores a player address sent without the key, and a spoofed X-Forwarded-For', async () => {
    const guess = await setup({ WEB_API_KEY: KEY, RATE_CASE_CODE_ATTEMPTS_PER_HOUR: '2', TRUST_PROXY_HOPS: '0' });
    expect((await guess({ 'x-player-ip': '203.0.113.1' })).statusCode).toBe(404);
    expect((await guess({ 'x-web-key': 'x'.repeat(40), 'x-player-ip': '203.0.113.2' })).statusCode).toBe(404);
    // Both counted against the connecting address, as is this third one with a made up forwarded address.
    expect((await guess({ 'x-forwarded-for': '198.51.100.9' })).statusCode).toBe(429);
  });

  it('never writes the shared key to the logs', async () => {
    const guess = await setup({ WEB_API_KEY: KEY, TRUST_PROXY_HOPS: '0' });
    logs.lines.length = 0;
    await guess({ 'x-web-key': KEY, 'x-player-ip': '203.0.113.1' });
    await new Promise((r) => setTimeout(r, 20)); // pino writes after the reply is sent
    expect(logs.lines.length).toBeGreaterThan(0);
    expect(logs.lines.join('')).not.toContain(KEY);
  });
});
