import { Global, Module } from '@nestjs/common';
import { CASE_STORE } from '../case/case.store.js';
import { MongoCaseStore } from '../case/mongo-case-store.js';
import { MongoRateLimiter, MongoUsageLedger, RATE_LIMITER, USAGE_LEDGER } from '../limits/usage.js';
import { GAME_STORE, STORY_CATALOG } from './game.store.js';
import { MongoGameStore, MongoStoryCatalog } from './mongo-game-store.js';

/** Game persistence. Every port has an in memory version in tests/helpers.ts. */
@Global()
@Module({
  providers: [
    { provide: GAME_STORE, useClass: MongoGameStore },
    { provide: STORY_CATALOG, useClass: MongoStoryCatalog },
    { provide: CASE_STORE, useClass: MongoCaseStore },
    { provide: USAGE_LEDGER, useClass: MongoUsageLedger },
    { provide: RATE_LIMITER, useClass: MongoRateLimiter },
  ],
  exports: [GAME_STORE, STORY_CATALOG, CASE_STORE, USAGE_LEDGER, RATE_LIMITER],
})
export class GameModule {}
