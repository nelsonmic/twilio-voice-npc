import { RateLimit, UsageCounter } from '../../infrastructure/database/models.js';

// Cost guards (PRD 27): usage counters and fixed window rate limits, kept in MongoDB so they
// hold across restarts and across server instances.

export interface UsageTotals {
  callSeconds: number;
  llmTokens: number;
  smsSent: number;
}

export interface UsageLedger {
  add(input: { callSeconds?: number; llmInputTokens?: number; llmOutputTokens?: number; smsSent?: number }, now: Date): Promise<void>;
  today(now: Date): Promise<UsageTotals>;
  total(): Promise<UsageTotals>;
}

export interface RateLimiter {
  /** Counts one hit against `key` in a fixed window. False once more than `limit` hits landed in it. */
  hit(key: string, limit: number, windowMs: number, now: Date): Promise<boolean>;
}

export const USAGE_LEDGER = Symbol('USAGE_LEDGER');
export const RATE_LIMITER = Symbol('RATE_LIMITER');

export const utcDay = (now: Date) => now.toISOString().slice(0, 10);

const toTotals = (row: { callSeconds?: number; llmInputTokens?: number; llmOutputTokens?: number; smsSent?: number } | null): UsageTotals => ({
  callSeconds: row?.callSeconds ?? 0,
  llmTokens: (row?.llmInputTokens ?? 0) + (row?.llmOutputTokens ?? 0),
  smsSent: row?.smsSent ?? 0,
});

export class MongoUsageLedger implements UsageLedger {
  async add(input: { callSeconds?: number; llmInputTokens?: number; llmOutputTokens?: number; smsSent?: number }, now: Date): Promise<void> {
    const inc = Object.fromEntries(Object.entries(input).filter(([, v]) => typeof v === 'number' && v > 0));
    if (!Object.keys(inc).length) return;
    await UsageCounter.bulkWrite(
      [utcDay(now), 'total'].map((day) => ({ updateOne: { filter: { day }, update: { $inc: inc }, upsert: true } })),
      { ordered: false },
    );
  }

  async today(now: Date): Promise<UsageTotals> {
    return toTotals(await UsageCounter.findOne({ day: utcDay(now) }).lean());
  }

  async total(): Promise<UsageTotals> {
    return toTotals(await UsageCounter.findOne({ day: 'total' }).lean());
  }
}

export class MongoRateLimiter implements RateLimiter {
  async hit(key: string, limit: number, windowMs: number, now: Date): Promise<boolean> {
    const window = Math.floor(now.getTime() / windowMs);
    const row = await RateLimit.findOneAndUpdate(
      { key: `${key}:${window}` },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) } },
      { upsert: true, returnDocument: 'after' },
    ).lean();
    return (row?.count ?? 1) <= limit;
  }
}

/** In memory versions, for tests and for running without a database in development. */
export class MemoryUsageLedger implements UsageLedger {
  readonly days = new Map<string, UsageTotals>();
  async add(input: { callSeconds?: number; llmInputTokens?: number; llmOutputTokens?: number; smsSent?: number }, now: Date) {
    for (const day of [utcDay(now), 'total']) {
      const t = this.days.get(day) ?? { callSeconds: 0, llmTokens: 0, smsSent: 0 };
      t.callSeconds += input.callSeconds ?? 0;
      t.llmTokens += (input.llmInputTokens ?? 0) + (input.llmOutputTokens ?? 0);
      t.smsSent += input.smsSent ?? 0;
      this.days.set(day, t);
    }
  }
  async today(now: Date) {
    return this.days.get(utcDay(now)) ?? { callSeconds: 0, llmTokens: 0, smsSent: 0 };
  }
  async total() {
    return this.days.get('total') ?? { callSeconds: 0, llmTokens: 0, smsSent: 0 };
  }
}

export class MemoryRateLimiter implements RateLimiter {
  readonly counts = new Map<string, number>();
  async hit(key: string, limit: number, windowMs: number, now: Date) {
    const k = `${key}:${Math.floor(now.getTime() / windowMs)}`;
    const n = (this.counts.get(k) ?? 0) + 1;
    this.counts.set(k, n);
    return n <= limit;
  }
}
