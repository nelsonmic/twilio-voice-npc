import type { Env } from '../../config/env.js';
import type { RateLimiter, UsageLedger } from './usage.js';

export type CallRefusal = 'daily-cap' | 'total-cap' | 'concurrent' | 'number-rate';

export const REFUSAL_LINES: Record<CallRefusal | 'player-daily', string> = {
  'daily-cap': 'The detective agency is closed for today. Please call back tomorrow.',
  'total-cap': 'The detective agency is closed for now. Thank you for playing.',
  concurrent: 'All our lines are busy right now. Please call back in a few minutes.',
  'number-rate': 'You have called a lot in the last hour. Please take a break and call back later.',
  'player-daily': 'That is enough detective work for one day. Please call back tomorrow.',
};

/**
 * Cost guards checked before a call is answered (PRD 27). Cheapest first; each one fails open on a
 * database error is not an option here, so errors propagate and the caller closes the line.
 */
export async function refuseCall(
  input: { from: string | null; now: Date; liveCalls: number },
  deps: { env: Env; usage: UsageLedger; limiter: RateLimiter },
): Promise<CallRefusal | null> {
  const { env } = deps;
  if (input.liveCalls >= env.LIMIT_CONCURRENT_CALLS) return 'concurrent';
  const [today, total] = await Promise.all([deps.usage.today(input.now), deps.usage.total()]);
  if (total.callSeconds >= env.CAP_TOTAL_CALL_MINUTES * 60) return 'total-cap';
  if (today.callSeconds >= env.CAP_DAILY_CALL_MINUTES * 60) return 'daily-cap';
  if (input.from && !(await deps.limiter.hit(`calls:${input.from}`, env.RATE_CALLS_PER_NUMBER_PER_HOUR, 3_600_000, input.now))) return 'number-rate';
  return null;
}
