import { Schema, model, type InferSchemaType, type Model } from 'mongoose';

// Mystery Inc. data model (PRD section 17), on MongoDB.
// Two rules are enforced by partial unique indexes, not just by code:
//   - one open investigation per player (PRD 4.4): `isOpen: true` is unique per player
//   - the active-call lock (PRD 6.4): `holdsLock: true` is unique per player
// Every write that changes `status` must set `isOpen` / `holdsLock` in the same update.

const { ObjectId } = Schema.Types;
const opts = { timestamps: true, versionKey: false } as const;

export const INVESTIGATION_OPEN_STATUSES = ['created', 'briefing', 'active'] as const;
export const CALL_LOCK_STATUSES = ['ringing', 'live'] as const;

// Players -------------------------------------------------------------------

const playerSchema = new Schema(
  {
    phoneNumber: { type: String, match: /^\+[1-9]\d{6,14}$/ }, // E.164; absent for withheld caller ID
    displayName: String,
    isGuest: { type: Boolean, default: true },
    lastSeenAt: { type: Date, default: Date.now },
  },
  opts,
);
playerSchema.index({ phoneNumber: 1 }, { unique: true, partialFilterExpression: { phoneNumber: { $type: 'string' } } });

const otpVerificationSchema = new Schema(
  {
    phoneNumber: { type: String, required: true },
    verificationProvider: { type: String, required: true },
    status: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    verifiedAt: Date,
  },
  opts,
);
otpVerificationSchema.index({ phoneNumber: 1, createdAt: -1 });

// Stories -------------------------------------------------------------------
// A story is authored as one validated document (src/modules/story/story.schema.ts) and stored
// whole in `content`, minus its truth. Characters also get their own documents so calls and
// transcript turns can point at them by id.

const voiceSchema = new Schema(
  {
    ttsProvider: { type: String, required: true, enum: ['Google', 'Amazon', 'ElevenLabs'] },
    voice: { type: String, required: true },
    language: { type: String, required: true },
  },
  { _id: false },
);

const storyTemplateSchema = new Schema(
  {
    slug: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    version: { type: Number, default: 1 },
    status: { type: String, enum: ['draft', 'published', 'retired'], default: 'draft' },
    /** The authored story without `truth`. Private: public routes only send what a presenter picks. */
    content: { type: Schema.Types.Mixed, required: true },
  },
  { ...opts, minimize: false },
);
storyTemplateSchema.index({ slug: 1, version: 1 }, { unique: true });
storyTemplateSchema.index({ status: 1, updatedAt: -1 });

const characterSchema = new Schema(
  {
    storyTemplateId: { type: ObjectId, ref: 'StoryTemplate', required: true },
    slug: { type: String, required: true },
    name: { type: String, required: true },
    role: { type: String, required: true },
    isHost: { type: Boolean, default: false },
    voice: { type: voiceSchema, required: true },
  },
  opts,
);
characterSchema.index({ storyTemplateId: 1, slug: 1 }, { unique: true });
characterSchema.index({ storyTemplateId: 1 }, { unique: true, partialFilterExpression: { isHost: true }, name: 'one_host_per_story' });

// Canonical truth (PRD 13.3). Never returned by a public route before the investigation is completed.
const storyTruthSchema = new Schema(
  {
    storyTemplateId: { type: ObjectId, ref: 'StoryTemplate', required: true, unique: true },
    culpritCharacterId: { type: ObjectId, ref: 'Character', required: true },
    truth: { type: Schema.Types.Mixed, required: true },
  },
  opts,
);

// Investigations --------------------------------------------------------------

const investigationSchema = new Schema(
  {
    playerId: { type: ObjectId, ref: 'Player', required: true },
    storyTemplateId: { type: ObjectId, ref: 'StoryTemplate', required: true },
    status: { type: String, enum: ['created', 'briefing', 'active', 'submitted', 'completed', 'abandoned'], default: 'active' },
    /** True while status is created, briefing or active. Unique per player. */
    isOpen: { type: Boolean, default: true },
    /** Short code read out on the phone and typed on the website (PRD 10.1 B). */
    caseCode: { type: String, required: true },
    /** SHA-256 of each website access token (case code exchange or texted link). Newest last, capped. */
    accessTokenHashes: { type: [String], default: [] },
    characters: {
      type: [{ characterId: { type: ObjectId, ref: 'Character', required: true }, status: { type: String, enum: ['available', 'unavailable'], default: 'available' } }],
      default: [],
    },
    /**
     * Story keys found so far (evidence, statements, timeline events, contradictions). Briefing
     * items are known from the start and not listed. When and from whom: `discovery` events.
     */
    discoveredKeys: { type: [String], default: [] },
    hintsUsed: { type: Number, default: 0 },
    /** A spoken accusation part way through (who, why, how, when, confirm). Cleared when filed or dropped. */
    pendingAccusation: { type: Schema.Types.Mixed, default: null },
    caseLinkSentAt: Date,
    startedAt: { type: Date, default: Date.now },
    completedAt: Date,
  },
  opts,
);
investigationSchema.index({ playerId: 1 }, { unique: true, partialFilterExpression: { isOpen: true }, name: 'one_open_investigation_per_player' });
investigationSchema.index({ playerId: 1, createdAt: -1 });
investigationSchema.index({ caseCode: 1 }, { unique: true });
investigationSchema.index({ accessTokenHashes: 1 });

// Calls -------------------------------------------------------------------------

const callSessionSchema = new Schema(
  {
    playerId: { type: ObjectId, ref: 'Player', required: true },
    investigationId: { type: ObjectId, ref: 'Investigation', required: true },
    twilioCallSid: { type: String, required: true, unique: true },
    relaySessionId: String,
    relayTokenHash: String,
    activeCharacterId: { type: ObjectId, ref: 'Character' },
    status: { type: String, enum: ['ringing', 'live', 'ended', 'failed', 'rejected'], default: 'ringing' },
    /** True while status is ringing or live. Unique per player: the active-call lock. */
    holdsLock: { type: Boolean, default: true },
    startedAt: { type: Date, default: Date.now },
    endedAt: Date,
    /** From Twilio's final status callback. */
    durationSeconds: Number,
    disconnectReason: String,
  },
  opts,
);
callSessionSchema.index({ playerId: 1 }, { unique: true, partialFilterExpression: { holdsLock: true }, name: 'one_live_call_per_player' });
callSessionSchema.index({ relayTokenHash: 1 }, { unique: true, partialFilterExpression: { relayTokenHash: { $type: 'string' } } });
callSessionSchema.index({ investigationId: 1, startedAt: -1 });
callSessionSchema.index({ playerId: 1, startedAt: -1 });

const conversationTurnSchema = new Schema(
  {
    investigationId: { type: ObjectId, ref: 'Investigation', required: true },
    callSessionId: { type: ObjectId, ref: 'CallSession', required: true },
    characterId: { type: ObjectId, ref: 'Character' },
    speaker: { type: String, enum: ['player', 'character', 'system'], required: true },
    content: { type: String, required: true },
    interrupted: { type: Boolean, default: false },
  },
  opts,
);
conversationTurnSchema.index({ callSessionId: 1, createdAt: 1 });
// Character memory (PRD 8.5): the recent turns with one character, across calls.
conversationTurnSchema.index({ investigationId: 1, characterId: 1, createdAt: -1 });

// Auditable record of game events (PRD 17.16). Recaps and "found in" labels come from this.
const investigationEventSchema = new Schema(
  {
    investigationId: { type: ObjectId, ref: 'Investigation', required: true },
    callSessionId: { type: ObjectId, ref: 'CallSession' },
    eventType: { type: String, required: true },
    eventData: { type: Schema.Types.Mixed, default: {} },
  },
  opts,
);
investigationEventSchema.index({ investigationId: 1, createdAt: 1 });

// Accusation and results ---------------------------------------------------------

const investigationSubmissionSchema = new Schema(
  {
    investigationId: { type: ObjectId, ref: 'Investigation', required: true, unique: true },
    /** The accusation as submitted: story keys plus the free text explanation. */
    answer: { type: Schema.Types.Mixed, required: true },
    isCorrect: { type: Boolean, required: true },
    score: { type: Number, required: true },
    breakdown: { type: Schema.Types.Mixed, required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  opts,
);

const leaderboardEntrySchema = new Schema(
  {
    playerId: { type: ObjectId, ref: 'Player', required: true },
    investigationId: { type: ObjectId, ref: 'Investigation', required: true, unique: true },
    score: { type: Number, required: true },
    completionTimeMs: { type: Number, required: true },
  },
  opts,
);
leaderboardEntrySchema.index({ score: -1, completionTimeMs: 1 });

// Cost guards (PRD 27) ----------------------------------------------------------

/** One document per UTC day plus one with day "total". Incremented atomically with $inc. */
const usageCounterSchema = new Schema(
  {
    day: { type: String, required: true, unique: true },
    callSeconds: { type: Number, default: 0 },
    llmInputTokens: { type: Number, default: 0 },
    llmOutputTokens: { type: Number, default: 0 },
    smsSent: { type: Number, default: 0 },
  },
  opts,
);

/** Fixed window counters for rate limits. MongoDB removes them an hour after the window ends. */
const rateLimitSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  opts,
);
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const Player = model('Player', playerSchema);
export const OtpVerification = model('OtpVerification', otpVerificationSchema);
export const StoryTemplate = model('StoryTemplate', storyTemplateSchema);
export const Character = model('Character', characterSchema);
export const StoryTruth = model('StoryTruth', storyTruthSchema);
export const Investigation = model('Investigation', investigationSchema);
export const CallSession = model('CallSession', callSessionSchema);
export const ConversationTurn = model('ConversationTurn', conversationTurnSchema);
export const InvestigationEvent = model('InvestigationEvent', investigationEventSchema);
export const InvestigationSubmission = model('InvestigationSubmission', investigationSubmissionSchema);
export const LeaderboardEntry = model('LeaderboardEntry', leaderboardEntrySchema);
export const UsageCounter = model('UsageCounter', usageCounterSchema);
export const RateLimit = model('RateLimit', rateLimitSchema);

export const MODELS: Model<any>[] = [
  Player,
  OtpVerification,
  StoryTemplate,
  Character,
  StoryTruth,
  Investigation,
  CallSession,
  ConversationTurn,
  InvestigationEvent,
  InvestigationSubmission,
  LeaderboardEntry,
  UsageCounter,
  RateLimit,
];
