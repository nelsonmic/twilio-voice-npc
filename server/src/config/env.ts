import { z } from 'zod';

// The one door in (spec _root/0001): only this file reads process.env. Everything else receives
// the frozen, typed result. loadEnv never throws: each variable resolves on its own and ends in
// one of five report states, and the report never carries a value.

/** Secrets: redacted in logs, never returned by a route, never given a NEXT_PUBLIC_ name. */
export const SECRET_KEYS = ['TWILIO_AUTH_TOKEN', 'MONGODB_URI', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'OPENROUTER_API_KEY', 'WEB_API_KEY'] as const;
export type SecretKey = (typeof SECRET_KEYS)[number];

export type ReportState = 'set' | 'missing' | 'default' | 'invalid (defaulted)' | 'invalid (unset)';
export type EnvReport = Record<string, ReportState>;
/** A problem found while parsing: the key and zod's issue codes only, never the input. */
export interface EnvIssue {
  key: string;
  codes: string[];
}

interface Field<T, HasDefault extends boolean> {
  schema: z.ZodType<T, unknown>;
  fallback: HasDefault extends true ? T : undefined;
  hasDefault: HasDefault;
}
/** A variable with a safe default. */
const withDefault = <T>(schema: z.ZodType<T, unknown>, fallback: T): Field<T, true> => ({ schema, fallback, hasDefault: true });
/** A variable with no default: absent means not set, and code that needs it fails closed. */
const optional = <T>(schema: z.ZodType<T, unknown>): Field<T, false> => ({ schema, fallback: undefined, hasDefault: false });

const int = (min = 0) => z.coerce.number().int().min(min);
const bool = () => z.stringbool();
/** Bare public host: no scheme, no path, no trailing slash. */
const BARE_HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:\d{1,5})?$/i;

const FIELDS = {
  NODE_ENV: withDefault(z.enum(['development', 'test', 'production']), 'development'),
  HOST: withDefault(z.string().trim().min(1), '127.0.0.1'),
  PORT: withDefault(int(1).max(65535), 9101),
  // Proxies in front of this server (the host's load balancer). 0 trusts no X-Forwarded-For.
  TRUST_PROXY_HOPS: withDefault(int(0).max(5), 0),
  LOG_LEVEL: withDefault(z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']), 'info'),

  MONGODB_URI: withDefault(z.string().trim().regex(/^mongodb(\+srv)?:\/\//), 'mongodb://127.0.0.1:27018/mystery-inc-dev'),
  ALLOW_REMOTE_DATABASE: withDefault(z.enum(['true', 'false']), 'false'),

  PUBLIC_HOST: optional(z.string().trim().regex(BARE_HOST)),
  // Shared with the website's server: proves a request comes from it, so the player address it
  // forwards can be believed (rate limits per player). At least 32 characters.
  WEB_API_KEY: optional(z.string().trim().min(32)),
  WEB_BASE_URL: withDefault(z.url({ protocol: /^https?$/ }).transform((v) => v.replace(/\/+$/, '')), 'http://localhost:3100'),

  TWILIO_ACCOUNT_SID: optional(z.string().trim().regex(/^AC[0-9a-f]{32}$/i)),
  // Trimmed, then exactly 32 hex characters: an empty or padded key would make signatures forgeable.
  TWILIO_AUTH_TOKEN: optional(z.string().trim().regex(/^[0-9a-f]{32}$/i)),
  TWILIO_PHONE_NUMBER: optional(z.string().trim().regex(/^\+[1-9]\d{6,14}$/)),

  // Vendors (spec _root/0002): each has a mock adapter, picked when the real one is not configured.
  LLM_PROVIDER: withDefault(z.enum(['mock', 'anthropic', 'openai', 'openrouter']), 'mock'),
  LLM_MODEL: optional(z.string().trim().min(1)),
  // openai and openrouter only: current Claude models reject sampling settings (anthropic uses LLM_EFFORT).
  LLM_TEMPERATURE: withDefault(z.coerce.number().min(0).max(1), 0.7),
  LLM_EFFORT: withDefault(z.enum(['low', 'medium', 'high']), 'low'),
  LLM_MAX_OUTPUT_TOKENS: withDefault(int(16).max(4096), 1024),
  LLM_TIMEOUT_MS: withDefault(int(500).max(60_000), 8000),
  ANTHROPIC_API_KEY: optional(z.string().trim().min(1)),
  OPENAI_API_KEY: optional(z.string().trim().min(1)),
  OPENROUTER_API_KEY: optional(z.string().trim().min(1)),
  SMS_PROVIDER: withDefault(z.enum(['mock', 'twilio']), 'mock'),

  STT_PROVIDER: optional(z.enum(['Google', 'Deepgram'])),
  STT_SPEECH_MODEL: optional(z.string().trim().min(1)),
  RELAY_INTERRUPTIBLE: withDefault(z.enum(['none', 'dtmf', 'speech', 'any']), 'any'),
  RELAY_SWITCH_MODE: withDefault(z.enum(['config', 'handoff']), 'config'),

  LIMIT_CALL_MINUTES: withDefault(int(1).max(240), 20),
  LIMIT_INVESTIGATION_DAYS: withDefault(int(1).max(365), 7),
  LIMIT_CALLS_PER_PLAYER_PER_DAY: withDefault(int(1), 10),
  LIMIT_CONCURRENT_CALLS: withDefault(int(1), 5),
  LIMIT_ACCUSATION_ATTEMPTS: withDefault(int(1).max(10), 1),
  CAP_DAILY_CALL_MINUTES: withDefault(int(1), 30),
  CAP_TOTAL_CALL_MINUTES: withDefault(int(1), 250),
  CAP_DAILY_LLM_TOKENS: withDefault(int(1), 500_000),
  RATE_CALLS_PER_NUMBER_PER_HOUR: withDefault(int(1), 6),
  RATE_CASE_CODE_ATTEMPTS_PER_HOUR: withDefault(int(1), 20),
  // Every HTTP route except Twilio webhooks and health checks, per case token or per address.
  RATE_HTTP_REQUESTS_PER_MINUTE: withDefault(int(1), 240),

  FEATURE_SMS_CASE_LINK: withDefault(bool(), false),
  FEATURE_OTP_LOGIN: withDefault(bool(), false),
} as const;

type Fields = typeof FIELDS;
export type EnvKey = keyof Fields;
export type Env = Readonly<{
  [K in EnvKey]: Fields[K] extends Field<infer T, infer D> ? (D extends true ? T : T | undefined) : never;
}>;

export const ENV_KEYS = Object.keys(FIELDS) as EnvKey[];

export interface LoadedConfig {
  env: Env;
  report: EnvReport;
  issues: EnvIssue[];
  /** Cross-field problems (a provider chosen without its key), as plain sentences with no values. */
  warnings: string[];
}

/** Never throws. Empty strings count as not set. */
export function loadEnv(source: Record<string, string | undefined> = process.env): LoadedConfig {
  const env: Record<string, unknown> = {};
  const report: EnvReport = {};
  const issues: EnvIssue[] = [];

  for (const key of ENV_KEYS) {
    const field = FIELDS[key] as Field<unknown, boolean>;
    const raw = source[key];
    const value = typeof raw === 'string' && raw.trim() === '' ? undefined : raw;
    if (value === undefined) {
      env[key] = field.fallback;
      report[key] = field.hasDefault ? 'default' : 'missing';
      continue;
    }
    const parsed = field.schema.safeParse(value);
    if (parsed.success) {
      env[key] = parsed.data;
      report[key] = 'set';
    } else {
      issues.push({ key, codes: parsed.error.issues.map((issue) => issue.code) });
      env[key] = field.fallback;
      report[key] = field.hasDefault ? 'invalid (defaulted)' : 'invalid (unset)';
    }
  }

  const typed = env as Env;
  const warnings: string[] = [];
  if (typed.LLM_PROVIDER === 'anthropic' && !typed.ANTHROPIC_API_KEY) warnings.push('LLM_PROVIDER is anthropic but ANTHROPIC_API_KEY is not set: using the mock LLM');
  if (typed.LLM_PROVIDER === 'openai' && !typed.OPENAI_API_KEY) warnings.push('LLM_PROVIDER is openai but OPENAI_API_KEY is not set: using the mock LLM');
  if (typed.LLM_PROVIDER === 'openrouter' && !typed.OPENROUTER_API_KEY) warnings.push('LLM_PROVIDER is openrouter but OPENROUTER_API_KEY is not set: using the mock LLM');
  if (typed.SMS_PROVIDER === 'twilio' && !(typed.TWILIO_ACCOUNT_SID && typed.TWILIO_AUTH_TOKEN && typed.TWILIO_PHONE_NUMBER))
    warnings.push('SMS_PROVIDER is twilio but TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN or TWILIO_PHONE_NUMBER is not set: using the mock SMS sender');
  if (typed.FEATURE_SMS_CASE_LINK && typed.NODE_ENV === 'production' && /localhost|127\.0\.0\.1/.test(typed.WEB_BASE_URL))
    warnings.push('WEB_BASE_URL is a localhost address in production: case links will not be texted');

  return { env: Object.freeze(typed), report: Object.freeze(report), issues, warnings };
}

/** True when the report has anything a person should look at. */
export function reportHasProblems(config: LoadedConfig): boolean {
  return config.warnings.length > 0 || Object.values(config.report).some((s) => s === 'missing' || s.startsWith('invalid'));
}

/** Names from `keys` that are not set. */
export function missingOf<K extends EnvKey>(env: Env, keys: readonly K[]): K[] {
  return keys.filter((key) => env[key] === undefined || env[key] === '');
}
