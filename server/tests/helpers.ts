import { Writable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { WsAdapter } from '@nestjs/platform-ws';
import { Logger } from 'nestjs-pino';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ENV, LOADED_CONFIG } from '../src/config/config.module.js';
import { trustProxyHops } from '../src/infrastructure/http/client-ip.js';
import { configureHttp } from '../src/infrastructure/http/configure-http.js';
import { HttpPipelineModule } from '../src/infrastructure/http/http-pipeline.module.js';
import { loadEnv, type Env } from '../src/config/env.js';
import { DB_READINESS } from '../src/infrastructure/database/database.service.js';
import { HealthController } from '../src/health.controller.js';
import { AppLoggerModule } from '../src/infrastructure/logging/logger.module.js';
import type { CallSessionStatus } from '@mystery-inc/shared';
import { harrowHouse } from '../src/content/harrow-house.js';
import { CLOCK, type Clock } from '../src/infrastructure/clock.js';
import { LLM_CLIENT, type LlmClient } from '../src/infrastructure/llm/llm.port.js';
import { MockLlmClient } from '../src/infrastructure/llm/mock-llm.js';
import { MockSmsSender } from '../src/infrastructure/sms/mock-sms.js';
import { SMS_SENDER } from '../src/infrastructure/sms/sms.port.js';
import { VendorsModule } from '../src/infrastructure/vendors.module.js';
import { CaseModule } from '../src/modules/case/case.module.js';
import { CASE_STORE, type CallRecord, type CaseRecord, type CaseStore, type SubmissionRecord, type TurnRecord } from '../src/modules/case/case.store.js';
import { GAME_STORE, STORY_CATALOG, type GameStore, type InvestigationState, type MemoryTurn, type PendingAccusation, type StoryCatalog } from '../src/modules/game/game.store.js';
import { GameModule } from '../src/modules/game/game.module.js';
import { MemoryRateLimiter, MemoryUsageLedger, RATE_LIMITER, USAGE_LEDGER } from '../src/modules/limits/usage.js';
import { normalizePhone } from '../src/modules/players/phone.js';
import { OrchestrationModule } from '../src/modules/orchestration/orchestration.module.js';
import { toRef } from '../src/modules/orchestration/orchestrator.js';
import { TURN_HANDLER, type TurnHandler } from '../src/modules/orchestration/turn.js';
import { StoryBook, splitStory } from '../src/modules/story/story-book.js';
import { storySchema } from '../src/modules/story/story.schema.js';
import type { CharacterRef, RelaySession, StartCallResult, VoiceStore } from '../src/modules/voice/store.js';
import { VoiceModule } from '../src/modules/voice/voice.module.js';
import { VOICE_STORE } from '../src/modules/voice/voice.tokens.js';

/** Explicit test settings: tests never read .env or the shell (spec _root/0001 rule 8). */
export const TEST_AUTH_TOKEN = '0123456789abcdef0123456789abcdef';
export const TEST_SOURCE: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '9999',
  LOG_LEVEL: 'silent',
  MONGODB_URI: 'mongodb://127.0.0.1:27018/unused',
  PUBLIC_HOST: 'game.example.test',
  TWILIO_ACCOUNT_SID: `AC${'0'.repeat(32)}`, // fake, built at runtime so secret scanners skip it
  TWILIO_AUTH_TOKEN: TEST_AUTH_TOKEN,
  TWILIO_PHONE_NUMBER: '+15005550001',
  // Tests stand behind one proxy, so x-forwarded-for picks the caller address.
  TRUST_PROXY_HOPS: '1',
};
export const testConfig = (overrides: Record<string, string | undefined> = {}) => loadEnv({ ...TEST_SOURCE, ...overrides });
export const TEST_ENV: Env = testConfig().env;

/** The real published story, indexed the way MongoStoryCatalog builds it. */
export const STORY = storySchema.parse(harrowHouse);
export const { content: STORY_CONTENT, truth: STORY_TRUTH } = splitStory(STORY);
export const BOOK = new StoryBook('story-1', STORY_CONTENT, Object.fromEntries(STORY.characters.map((c) => [c.slug, `char-${c.slug}`])));
export const HOST: CharacterRef = toRef(BOOK.host);
export const SUSPECT: CharacterRef = toRef(BOOK.character('margaret-crane')!);

interface MemCall {
  id: string;
  callSid: string;
  player: string;
  token: string | null;
  character: CharacterRef;
  live: boolean;
  status: CallSessionStatus;
  startedAt: Date;
  durationSeconds: number | null;
}

/**
 * The whole database in memory: VoiceStore, GameStore, StoryCatalog and CaseStore with the same
 * rules as the MongoDB versions (one live call per player, one investigation, idempotent discoveries).
 */
export class MemoryVoiceStore implements VoiceStore, GameStore, StoryCatalog, CaseStore {
  callLog: MemCall[] = [];
  turns: { investigationId: string; callSessionId: string; characterId: string | null; speaker: string; content: string; interrupted?: boolean; at: Date }[] = [];
  ended: string[] = [];
  storyPublished = true;
  inv: InvestigationState = { id: 'inv-1', playerId: 'player-1', storyTemplateId: 'story-1', status: 'active', caseCode: 'K7MQ2P', discovered: [], hintsUsed: 0 };
  found = new Map<string, { from: string | null; callNumber: number | null; at: Date }>();
  tokens = new Map<string, string>();
  /** When inv started: website access ends LIMIT_INVESTIGATION_DAYS later. */
  invStartedAt = new Date('2026-12-13T09:00:00Z');
  submission: SubmissionRecord | null = null;
  linkSent = false;
  phoneNumber: string | null = '+14155552671';
  private n = 0;

  async ping() {}

  // VoiceStore --------------------------------------------------------------
  async startCall(input: { callSid: string; from: string | undefined; callsPerDay?: number }): Promise<StartCallResult> {
    if (!this.storyPublished) return { kind: 'no-story' };
    const phone = normalizePhone(input.from);
    const player = phone ?? `anon-${input.callSid}`;
    const retry = this.callLog.find((c) => c.callSid === input.callSid && c.live);
    if (!retry && this.callLog.some((c) => c.player === player && c.live)) return { kind: 'busy' };
    if (!retry && phone && input.callsPerDay !== undefined && this.callLog.filter((c) => c.player === player).length >= input.callsPerDay)
      return { kind: 'player-daily' };
    const token = `tok-${input.callSid}`;
    let call: MemCall;
    if (retry) {
      call = retry;
      call.token = token;
    } else {
      call = { id: `cs-${input.callSid}`, callSid: input.callSid, player, token, character: HOST, live: true, status: 'ringing', startedAt: new Date(), durationSeconds: null };
      this.callLog.push(call);
    }
    return {
      kind: 'ok',
      callSessionId: call.id,
      investigationId: this.inv.id,
      storyTemplateId: this.inv.storyTemplateId,
      host: HOST,
      relayToken: token,
      isNewPlayer: this.callLog.length === 1,
      anonymous: phone === null,
      caseCode: this.inv.caseCode,
      callNumber: this.callLog.length,
      discovered: [...this.inv.discovered],
      retry: !!retry,
    };
  }

  async liveCallCount() {
    return this.callLog.filter((c) => c.live).length;
  }

  async findRelaySession(relayToken: string): Promise<RelaySession | null> {
    const c = this.callLog.find((x) => x.live && x.token === relayToken);
    if (!c) return null;
    c.token = null; // single use, like the MongoDB store
    return { callSessionId: c.id, investigationId: this.inv.id, twilioCallSid: c.callSid, activeCharacter: c.character };
  }

  async markLive(callSessionId: string) {
    const c = this.callLog.find((x) => x.id === callSessionId);
    if (c) c.status = 'live';
  }

  async recordTurn(input: { callSessionId: string; investigationId: string; characterId: string | null; speaker: string; content: string; interrupted?: boolean }) {
    this.turns.push({ ...input, at: new Date(Date.now() + this.turns.length) });
  }

  async prepareHandoff(input: { callSid: string; characterId: string }) {
    const c = this.callLog.find((x) => x.callSid === input.callSid && x.live);
    const character = BOOK.characterById(input.characterId);
    if (!c || !character) return null;
    c.character = toRef(character);
    c.token = `tok${++this.n}-${input.callSid}`;
    return { character: c.character, relayToken: c.token };
  }

  async endCall(input: { callSid: string; status: 'ended' | 'failed'; durationSeconds?: number }) {
    const c = this.callLog.find((x) => x.callSid === input.callSid);
    if (!c) return;
    if (c.live) {
      c.live = false;
      c.status = input.status;
      this.ended.push(input.callSid);
    }
    if (input.durationSeconds !== undefined) c.durationSeconds = input.durationSeconds;
  }

  // GameStore and StoryCatalog -------------------------------------------------
  async investigation(id: string) {
    return id === this.inv.id ? { ...this.inv, discovered: [...this.inv.discovered] } : null;
  }

  async addDiscoveries(input: { callSessionId: string; characterSlug: string; keys: string[] }) {
    const callNumber = this.callLog.findIndex((c) => c.id === input.callSessionId) + 1 || null;
    for (const key of input.keys) {
      if (this.inv.discovered.includes(key)) continue;
      this.inv.discovered.push(key);
      this.found.set(key, { from: input.characterSlug, callNumber, at: new Date() });
    }
  }

  async recentTurns(input: { investigationId: string; characterId: string; limit: number }): Promise<MemoryTurn[]> {
    return this.turns
      .filter((t) => t.investigationId === input.investigationId && t.characterId === input.characterId && t.speaker !== 'system')
      .slice(-input.limit)
      .map((t) => ({ speaker: t.speaker as MemoryTurn['speaker'], content: t.content }));
  }

  async setActiveCharacter(input: { callSessionId: string; characterId: string }) {
    const c = this.callLog.find((x) => x.id === input.callSessionId);
    const character = BOOK.characterById(input.characterId);
    if (c && character) c.character = toRef(character);
  }

  async useHint() {
    this.inv.hintsUsed += 1;
  }

  async setPendingAccusation(investigationId: string, pending: PendingAccusation | null) {
    if (investigationId === this.inv.id) this.inv.pendingAccusation = pending;
  }

  async abandon(investigationId: string) {
    if (investigationId === this.inv.id && this.inv.status === 'active') this.inv.status = 'abandoned';
  }

  async book(id: string) {
    return id === 'story-1' ? BOOK : null;
  }

  async published() {
    return this.storyPublished ? BOOK : null;
  }

  async truth(id: string) {
    return id === 'story-1' ? STORY_TRUTH : null;
  }

  // CaseStore ------------------------------------------------------------------
  async issueAccessToken(investigationId: string) {
    const token = `access-${++this.n}-${investigationId}`;
    this.tokens.set(token, investigationId);
    return token;
  }

  async investigationByToken(token: string) {
    const investigationId = this.tokens.get(token);
    return investigationId && this.inv.status !== 'abandoned' ? { investigationId, startedAt: this.invStartedAt } : null;
  }

  async investigationByCaseCode(code: string) {
    return code === this.inv.caseCode && this.inv.status !== 'abandoned' ? { investigationId: this.inv.id, startedAt: this.invStartedAt } : null;
  }

  async caseRecord(investigationId: string): Promise<CaseRecord | null> {
    const state = await this.investigation(investigationId);
    if (!state) return null;
    return {
      state,
      found: new Map(this.found),
      spokenTo: new Set(this.turns.filter((t) => t.speaker === 'character' && t.characterId).map((t) => t.characterId!)),
      calls: this.callLog.length,
      startedAt: this.invStartedAt,
      submission: this.submission,
    };
  }

  async calls(investigationId: string): Promise<CallRecord[]> {
    if (investigationId !== this.inv.id) return [];
    return this.callLog.map((c, i) => ({
      id: c.id,
      number: i + 1,
      startedAt: c.startedAt,
      durationSeconds: c.durationSeconds,
      status: c.status,
      characterIds: [...new Set(this.turns.filter((t) => t.callSessionId === c.id && t.speaker === 'character' && t.characterId).map((t) => t.characterId!))],
      discoveries: [...this.found].filter(([, f]) => f.callNumber === i + 1).map(([k]) => k),
      turns: this.turns.filter((t) => t.callSessionId === c.id).length,
    }));
  }

  async transcript(investigationId: string, callId: string) {
    const call = (await this.calls(investigationId)).find((c) => c.id === callId);
    if (!call) return null;
    const turns: TurnRecord[] = this.turns
      .filter((t) => t.callSessionId === callId)
      .map((t) => ({ speaker: t.speaker as TurnRecord['speaker'], characterId: t.characterId, content: t.content, interrupted: !!t.interrupted, at: t.at }));
    return { call, turns };
  }

  async submit(investigationId: string, record: SubmissionRecord) {
    if (investigationId !== this.inv.id || this.inv.status !== 'active') return false;
    this.inv.status = 'completed';
    this.submission = record;
    return true;
  }

  async claimCaseLink(callSid: string) {
    const c = this.callLog.find((x) => x.callSid === callSid);
    if (!c || this.linkSent || !this.phoneNumber) return null;
    this.linkSent = true;
    return { investigationId: this.inv.id, phoneNumber: this.phoneNumber, caseCode: this.inv.caseCode };
  }
}

/** A log destination that keeps every line, for redaction tests. */
export function captureLogs(): { stream: Writable; lines: string[] } {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { stream, lines };
}

/** Stands in for DatabaseModule: readiness is a flag, so no test needs MongoDB. */
const readiness = { ready: true, isReady() { return this.ready; } };
@Global()
@Module({ providers: [{ provide: DB_READINESS, useValue: readiness }], exports: [DB_READINESS] })
class TestReadinessModule {}

/** A clock tests can move. */
export class TestClock implements Clock {
  constructor(public time = new Date('2026-12-13T12:00:00Z')) {}
  now() {
    return new Date(this.time);
  }
}

export interface TestApp {
  store: MemoryVoiceStore;
  llm: LlmClient;
  sms: MockSmsSender;
  usage: MemoryUsageLedger;
  limiter: MemoryRateLimiter;
  clock: TestClock;
}

/**
 * The Nest app as main.ts builds it, minus the database and the vendors: every store is the in
 * memory one above, the LLM and SMS are the mocks, and the clock is fixed. `env` overrides single
 * settings (raw strings, like a .env file); a value of undefined unsets one. `handler` replaces the
 * orchestrator. Pass a logStream to capture log lines.
 */
export async function createTestApp(
  opts: {
    store?: MemoryVoiceStore;
    handler?: TurnHandler;
    llm?: LlmClient;
    env?: Record<string, string | undefined>;
    logStream?: Writable;
    ready?: boolean;
  } = {},
) {
  readiness.ready = opts.ready ?? true;
  const deps: TestApp = {
    store: opts.store ?? new MemoryVoiceStore(),
    llm: opts.llm ?? new MockLlmClient(),
    sms: new MockSmsSender(),
    usage: new MemoryUsageLedger(),
    limiter: new MemoryRateLimiter(),
    clock: new TestClock(),
  };
  let builder = Test.createTestingModule({
    imports: [ConfigModule, TestReadinessModule, AppLoggerModule.forRoot({ destination: opts.logStream }), HttpPipelineModule, VendorsModule, GameModule, OrchestrationModule, VoiceModule, CaseModule],
    controllers: [HealthController],
  })
    .overrideProvider(LOADED_CONFIG)
    .useValue(testConfig(opts.env));
  for (const [token, value] of [
    [VOICE_STORE, deps.store],
    [GAME_STORE, deps.store],
    [STORY_CATALOG, deps.store],
    [CASE_STORE, deps.store],
    [USAGE_LEDGER, deps.usage],
    [RATE_LIMITER, deps.limiter],
    [LLM_CLIENT, deps.llm],
    [SMS_SENDER, deps.sms],
    [CLOCK, deps.clock],
  ] as const) {
    builder = builder.overrideProvider(token).useValue(value);
  }
  if (opts.handler) builder = builder.overrideProvider(TURN_HANDLER).useValue(opts.handler);
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter({ logger: false, forceCloseConnections: true, trustProxy: trustProxyHops(testConfig(opts.env).env.TRUST_PROXY_HOPS) }), {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.useWebSocketAdapter(new WsAdapter(app));
  await configureHttp(app, app.get<Env>(ENV));
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return Object.assign(app, { deps });
}
