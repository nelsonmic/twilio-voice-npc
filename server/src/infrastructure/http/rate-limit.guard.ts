import { createHash } from 'node:crypto';
import { Inject, Injectable, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectThrottlerOptions, InjectThrottlerStorage, ThrottlerGuard, type ThrottlerModuleOptions, type ThrottlerStorage } from '@nestjs/throttler';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { clientIp } from './client-ip.js';

/**
 * A request budget per caller on every HTTP route (RATE_HTTP_REQUESTS_PER_MINUTE), on top of the
 * stricter per purpose limits (case code guesses, calls per number). Routes opt out with
 * @SkipThrottle(): Twilio webhooks (signed, and Twilio's addresses are shared) and health checks.
 *
 * The case API is called by the website's server, so a player with a case token is counted by
 * that token (hashed, never stored as is). Other requests count per player address when the
 * website vouches for it (see client-ip.ts), else per connecting address.
 */
@Injectable()
export class HttpRateLimitGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    @Inject(ENV) private readonly env: Env,
  ) {
    super(options, storage, reflector);
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    // The relay WebSocket has its own limits (one live call per player, call minutes).
    if (context.getType() !== 'http') return true;
    return super.canActivate(context);
  }

  protected override async getTracker(request: Record<string, unknown>): Promise<string> {
    const headers = (request.headers ?? {}) as Record<string, string | string[] | undefined>;
    const auth = headers.authorization;
    if (typeof auth === 'string' && /^Bearer \S+$/.test(auth))
      return `case:${createHash('sha256').update(auth.slice(7)).digest('hex').slice(0, 32)}`;
    return `ip:${clientIp({ ip: String(request.ip), headers }, this.env.WEB_API_KEY)}`;
  }
}
