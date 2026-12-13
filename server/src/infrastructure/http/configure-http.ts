import helmet from '@fastify/helmet';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Env } from '../../config/env.js';

/** Browser origins allowed to call the API: the website only (local ports too outside production). */
export function corsOrigins(env: Env): string[] {
  return env.NODE_ENV === 'production'
    ? [env.WEB_BASE_URL]
    : [...new Set([env.WEB_BASE_URL, 'http://localhost:3100', 'http://127.0.0.1:3100'])];
}

/**
 * The HTTP layer every request passes through, shared by main.ts and the tests so both run the
 * same stack: security headers (helmet) and CORS. Rate limits, validation and the error format
 * live in HttpPipelineModule, because they need Nest's route metadata.
 */
export async function configureHttp(app: NestFastifyApplication, env: Env): Promise<void> {
  // The API serves JSON and TwiML, never pages, so the strictest content policy costs nothing.
  await app.register(helmet as never, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
  app.enableCors({
    origin: corsOrigins(env),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
}
