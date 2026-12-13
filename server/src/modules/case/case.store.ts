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
}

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
  investigationByToken(token: string): Promise<string | null>;
  investigationByCaseCode(code: string): Promise<string | null>;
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
