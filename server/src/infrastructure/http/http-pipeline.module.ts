import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { HttpErrorFilter } from './http-error.filter.js';
import { HttpRateLimitGuard } from './rate-limit.guard.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

/**
 * Global request pipeline: rate limit (guard, runs before route guards), zod validation (pipe)
 * and one error format (filter). Helmet and CORS are in configureHttp. Counts are kept in memory:
 * the server runs as one process, and the per purpose limits that must survive a restart
 * (case codes, calls, cost caps) are in MongoDB.
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: env.RATE_HTTP_REQUESTS_PER_MINUTE }],
        errorMessage: 'too many requests, try again in a minute',
      }),
    }),
  ],
  providers: [
    { provide: APP_GUARD, useClass: HttpRateLimitGuard },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_FILTER, useClass: HttpErrorFilter },
  ],
})
export class HttpPipelineModule {}
