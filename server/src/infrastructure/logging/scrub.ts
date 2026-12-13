import { Writable } from 'node:stream';
import pino, { type Logger, type LoggerOptions } from 'pino';
import { SECRET_KEYS, type Env } from '../../config/env.js';

// Key based redaction can't reach a secret inside a message (a Mongo URI with user:pass@ in
// err.message), so every log line also passes through scrubSecrets.

const MONGO_URI = /mongodb(?:\+srv)?:\/\/[^\s"'\\]+/g;

/** pino redact paths for every secret, next to the request headers that carry credentials. */
export const redactPaths: string[] = [
  'req.headers["x-twilio-signature"]',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-web-key"]',
  ...SECRET_KEYS.flatMap((key) => [key, `*.${key}`, `env.${key}`, `config.${key}`]),
];

let secretValues: string[] = [];
/** Registers the live secret values so scrubSecrets can replace them wherever they appear. */
export function registerSecrets(env: Env): void {
  secretValues = SECRET_KEYS.map((key) => env[key]).filter((value): value is string => typeof value === 'string' && value.length >= 6);
}

/** Removes Mongo credentials and any registered secret value from a string. */
export function scrubSecrets(text: string): string {
  let out = text.replace(MONGO_URI, 'mongodb://[redacted]');
  for (const secret of secretValues) out = out.split(secret).join('[redacted]');
  return out;
}

/** Kept for callers of the earlier name. */
export const scrubLine = scrubSecrets;

/** Wraps a log destination so no line it receives can carry a database URI or a secret value. */
export function scrubbingStream(target: NodeJS.WritableStream): Writable {
  return new Writable({
    write(chunk, _encoding, callback) {
      target.write(scrubSecrets(chunk.toString()));
      callback();
    },
  });
}

/** The crash logger used by main.ts: same redaction and scrubbing as the app logger. */
export function crashLogger(options: LoggerOptions = {}): Logger {
  return pino({ ...options, redact: redactPaths }, scrubbingStream(process.stderr));
}
