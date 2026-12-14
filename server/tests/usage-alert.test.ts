import { beforeEach, expect, test } from 'vitest';
import { signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { ACCOUNT_PATHS } from '../src/modules/voice/voice-paths.js';
import { captureLogs, createTestApp, TEST_AUTH_TOKEN, TEST_ENV } from './helpers.js';

// One capture stream per test file: nestjs-pino keeps the first app's root logger for the process.
const logs = captureLogs();
beforeEach(() => {
  logs.lines.length = 0;
});

const path = ACCOUNT_PATHS.usageAlert;
const FIRED = {
  AccountSid: TEST_ENV.TWILIO_ACCOUNT_SID!,
  UsageTriggerSid: `UT${'1'.repeat(32)}`,
  UsageCategory: 'totalprice',
  TriggerBy: 'price',
  TriggerValue: '3',
  CurrentValue: '3.12',
  Recurring: 'daily',
  DateFired: 'Mon, 14 Dec 2026 12:00:00 +0000',
  IdempotencyToken: 'AC-UT-2026-12-14',
};

async function post(params: Record<string, string>, signature?: string, env: Record<string, string | undefined> = {}) {
  const app = await createTestApp({ logStream: logs.stream, env: { LOG_LEVEL: 'info', ...env } });
  try {
    return await app.getHttpAdapter().getInstance().inject({
      method: 'POST',
      url: path,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-twilio-signature': signature ?? signTwilioRequest(TEST_AUTH_TOKEN, `https://${TEST_ENV.PUBLIC_HOST}${path}`, params),
      },
      payload: new URLSearchParams(params).toString(),
    });
  } finally {
    await app.close();
  }
}

const alertLines = () => logs.lines.filter((l) => l.includes('Twilio spend alert')).map((l) => JSON.parse(l));

test('a signed trigger is logged at error level with its values', async () => {
  const res = await post(FIRED);
  expect(res.statusCode).toBe(204);
  const [line] = alertLines();
  expect(line.level).toBe(50);
  expect(line).toMatchObject({ category: 'totalprice', triggerValue: '3', currentValue: '3.12', recurring: 'daily' });
  expect(logs.lines.join('')).not.toContain(FIRED.IdempotencyToken);
});

test('an unsigned or wrongly signed request is refused and not logged as an alert', async () => {
  expect((await post(FIRED, 'bogus')).statusCode).toBe(403);
  expect(alertLines()).toHaveLength(0);
});

test('a trigger for another account is ignored', async () => {
  const res = await post({ ...FIRED, AccountSid: `AC${'9'.repeat(32)}` });
  expect(res.statusCode).toBe(204);
  expect(alertLines()).toHaveLength(0);
});

test('missing Twilio config answers 503, so Twilio retries later', async () => {
  expect((await post(FIRED, undefined, { TWILIO_AUTH_TOKEN: undefined })).statusCode).toBe(503);
});
