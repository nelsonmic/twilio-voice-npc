import type { AccusationInput, CallSessionStatus, FoundIn, ScoreLine } from '@mystery-inc/shared';
import type { InvestigationState } from '../game/game.store.js';

export interface SubmissionRecord {
  answer: AccusationInput;
  score: number;
  isCorrect: boolean;
  breakdown: ScoreLine[];
  submittedAt: Date;
}

/** Raw case data for the website; the service turns it into the redacted view. */
export interface CaseRecord {
  state: InvestigationState;
  /** Key -> where it was found (character slug, call number, time). */
  found: Map<string, { from: string | null; callNumber: number | null; at: Date }>;
  /** Character ids that have spoken on a call. */
  spokenTo: Set<string>;
  calls: number;
  submission: SubmissionRecord | null;
  /** When the investigation started: its website access ends LIMIT_INVESTIGATION_DAYS later. */
  startedAt: Date;
}

/** An investigation a token or case code points at, with when it started. */
export interface CaseAccess {
  investigationId: string;
  startedAt: Date;
}

/**
 * When website access to an investigation ends: LIMIT_INVESTIGATION_DAYS after it started, the
 * same moment the next call would close it as abandoned. Tokens and the case code stop together.
 */
export const accessExpiresAt = (startedAt: Date, investigationDays: number) => new Date(startedAt.getTime() + investigationDays * 86_400_000);

export interface CallRecord {
  id: string;
  number: number;
  startedAt: Date;
  durationSeconds: number | null;
  status: CallSessionStatus;
  characterIds: string[];
  discoveries: string[];
  turns: number;
}

export interface TurnRecord {
  speaker: 'player' | 'character' | 'system';
  characterId: string | null;
  content: string;
  interrupted: boolean;
  at: Date;
}

/** Persistence behind the case file API and the texted link. MongoDB in production. */
export interface CaseStore {
  /** Creates a website access token for the investigation and keeps only its hash. */
  issueAccessToken(investigationId: string): Promise<string>;
  investigationByToken(token: string): Promise<CaseAccess | null>;
  investigationByCaseCode(code: string): Promise<CaseAccess | null>;
  caseRecord(investigationId: string): Promise<CaseRecord | null>;
  calls(investigationId: string): Promise<CallRecord[]>;
  transcript(investigationId: string, callId: string): Promise<{ call: CallRecord; turns: TurnRecord[] } | null>;
  /** Saves the accusation and closes the investigation. False if one was already submitted or the case is not open. */
  submit(investigationId: string, record: SubmissionRecord): Promise<boolean>;
  /** For the texted link: the caller's number and investigation, once per investigation. Null when already sent. */
  claimCaseLink(callSid: string): Promise<{ investigationId: string; phoneNumber: string; caseCode: string } | null>;
}

export const CASE_STORE = Symbol('CASE_STORE');
export type { FoundIn };
