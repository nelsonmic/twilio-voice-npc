import { createHash } from 'node:crypto';
import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * A request budget per caller on every HTTP route (RATE_HTTP_REQUESTS_PER_MINUTE), on top of the
 * stricter per purpose limits (case code guesses, calls per number). Routes opt out with
 * @SkipThrottle(): Twilio webhooks (signed, and Twilio's addresses are shared) and health checks.
 *
 * The case API is called by the website's server, so every player arrives from one address. A
 * player with a case token is therefore counted by that token (hashed, never stored as is), so
 * one busy player can't use up everyone's budget. Requests without a token count per address.
 */
@Injectable()
export class HttpRateLimitGuard extends ThrottlerGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    // The relay WebSocket has its own limits (one live call per player, call minutes).
    if (context.getType() !== 'http') return true;
    return super.canActivate(context);
  }

  protected override async getTracker(request: Record<string, unknown>): Promise<string> {
    const auth = (request.headers as Record<string, unknown> | undefined)?.authorization;
    if (typeof auth === 'string' && /^Bearer \S+$/.test(auth))
      return `case:${createHash('sha256').update(auth.slice(7)).digest('hex').slice(0, 32)}`;
    return `ip:${String(request.ip)}`;
  }
}
