import { Controller, Get, Inject, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { ENV } from './config/config.module.js';
import { missingOf, type Env } from './config/env.js';
import { DB_READINESS, type DbReadiness } from './infrastructure/database/database.service.js';

/** Uptime checks poll these, so they are outside the HTTP rate limit. */
@Controller()
@SkipThrottle()
export class HealthController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB_READINESS) private readonly db: DbReadiness,
  ) {}

  /** Liveness only: the process is up. */
  @Get('/health')
  health() {
    return { ok: true };
  }

  /** Readiness: names what calls are still waiting for, never a value. */
  @Get('/ready')
  ready(@Res({ passthrough: true }) reply: FastifyReply) {
    const waiting: string[] = [];
    if (!this.db.isReady()) waiting.push('database');
    waiting.push(...missingOf(this.env, ['TWILIO_AUTH_TOKEN', 'PUBLIC_HOST'] as const));
    reply.code(waiting.length ? 503 : 200);
    return { ok: waiting.length === 0, waiting };
  }
}
