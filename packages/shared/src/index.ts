// Types shared by server and web. Keep this package free of runtime dependencies.

export const INVESTIGATION_STATUSES = ['created', 'briefing', 'active', 'submitted', 'completed', 'abandoned'] as const;
export type InvestigationStatus = (typeof INVESTIGATION_STATUSES)[number];

export const CALL_SESSION_STATUSES = ['ringing', 'live', 'ended', 'failed', 'rejected'] as const;
export type CallSessionStatus = (typeof CALL_SESSION_STATUSES)[number];

export type VerificationStatus = 'confirmed' | 'reported' | 'disputed' | 'unknown';

/** Conversation Relay TTS settings for one character (PRD 4.3). */
export interface VoiceConfig {
  ttsProvider: 'Google' | 'Amazon' | 'ElevenLabs';
  voice: string;
  language: string;
}

/**
 * A fact the player has not discovered yet. The real text never leaves the server;
 * the browser only gets a length hint to draw the redaction bar (PRD 21.6).
 */
export interface Redacted {
  redacted: true;
  lengthHint: number;
}

/** A statement not heard yet: blacked out, with a suggested question that draws it out. */
export interface HiddenStatement extends Redacted {
  ask?: string;
}

export type Revealable<T> = T | Redacted;

export function isRedacted<T>(value: Revealable<T>): value is Redacted {
  return typeof value === 'object' && value !== null && (value as Redacted).redacted === true;
}

export function redact(text: string): Redacted {
  return { redacted: true, lengthHint: Math.min(Math.max(text.length, 8), 160) };
}

// Case file API (server `/api/case/*`, read by the web BFF). Everything here is safe for the
// browser: undiscovered text arrives as Redacted, and the truth only after the case is closed.

/** Where and when a fact was found, for "Margaret, 2nd call" labels (PRD 21.7). */
export interface FoundIn {
  by: string | null;
  callNumber: number | null;
  at: string;
}

export interface CaseBriefing {
  caseNumber: string;
  crimeType: string;
  location: string;
  date: string;
  timeWindow: string;
  victim: { name: string; age: number; description: string };
  summary: string;
  background: string[];
  whoWasPresent: string;
  whySuspicious: string;
  objective: string[];
}

export interface CaseStatement {
  key: string;
  text: string;
  statementType: 'alibi' | 'sighting' | 'admission' | 'claim';
  time: string | null;
  found: FoundIn | null;
}

/** How a character is drawn (toon renderer). Public, like a photo. */
export interface CharacterLook {
  skin: string;
  hair: string;
  hairStyle: 'crop' | 'bob' | 'slick' | 'ponytail' | 'bun' | 'bald';
  eyes: string;
  outfit: 'trench' | 'suit' | 'cardigan' | 'blouse';
  outfitColor: string;
  shirtColor: string;
  accent: string;
  accessories: ('glasses' | 'pearls' | 'earrings' | 'tie' | 'scarf' | 'moustache')[];
}

export interface CaseSuspect {
  slug: string;
  name: string;
  shortName: string;
  role: string;
  relationshipToVictim: string;
  description: string;
  portraitUrl: string | null;
  look: CharacterLook | null;
  initialStatement: string;
  claimedWhereabouts: string;
  apparentMotive: string;
  statements: CaseStatement[];
  /** Statements this person has not made yet: drawn as redaction bars. */
  hiddenStatements: HiddenStatement[];
  spokenTo: boolean;
}

export interface CaseEvidence {
  key: string;
  title: Revealable<string>;
  description: Revealable<string>;
  evidenceType: Revealable<string>;
  source: string | null;
  status: VerificationStatus;
  inBriefing: boolean;
  /** Slugs of the people it points at, once found. */
  concerns: string[];
  found: FoundIn | null;
}

export interface CaseContradiction {
  key: string;
  summary: Revealable<string>;
  window: string | null;
  /** Labels of the two sides once found ("Daniel: on calls until 22:40"). */
  sides: [string, string] | null;
  found: FoundIn | null;
}

export interface CaseTimelineEvent {
  key: string;
  time: string;
  description: string;
  status: VerificationStatus;
  character: string | null;
  /** Slug of the character, to move their piece on the house board. */
  characterSlug: string | null;
  /** Room it happened in, when the story places it. */
  room: string | null;
  inBriefing: boolean;
}

export interface AccusationOption {
  key: string;
  label: string;
}

export interface AccusationForm {
  suspects: AccusationOption[];
  motives: AccusationOption[];
  methods: AccusationOption[];
  times: AccusationOption[];
  /** Found evidence and statements the player may cite. */
  evidence: AccusationOption[];
  /** Found contradictions the player may cite. */
  contradictions: AccusationOption[];
}

export interface AccusationInput {
  culprit: string;
  motive: string;
  method: string;
  time: string;
  evidence: string[];
  contradictions: string[];
  explanation: string;
}

export interface ScoreLine {
  label: string;
  points: number;
  max: number;
  note: string;
}

export interface CaseResult {
  score: number;
  maxScore: number;
  isCorrect: boolean;
  breakdown: ScoreLine[];
  answer: { culprit: string; motive: string; method: string; time: string; explanation: string };
  truth: { culprit: string; motive: string; method: string; time: string; solution: string; sequence: { time: string; event: string }[] };
  /** Key evidence the player never found. */
  missed: string[];
  submittedAt: string;
}

export interface CaseProgress {
  found: number;
  total: number;
  contradictionsFound: number;
  contradictionsTotal: number;
  calls: number;
  hintsUsed: number;
}

/** A found clue pinned to a room of the house board. */
export interface HouseClue {
  key: string;
  kind: 'evidence' | 'statement';
  title: string;
  by: string | null;
}

/** One room of the 3D house. Layout is public; only found clues carry text. */
export interface HouseRoom {
  key: string;
  name: string;
  blurb: string;
  floor: number;
  col: number;
  outside: boolean;
  found: HouseClue[];
  /** How many things are still to find here. A count, never the text. */
  hidden: number;
}

/** A suspect's piece on the board. */
export interface HousePiece {
  slug: string;
  name: string;
  /** Where they say they were: the piece's starting room. */
  claimedRoom: string | null;
  look: CharacterLook | null;
}

export interface CaseHouse {
  rooms: HouseRoom[];
  pieces: HousePiece[];
}

export interface CaseView {
  investigationId: string;
  caseCode: string;
  status: InvestigationStatus;
  title: string;
  description: string;
  phoneNumber: string | null;
  briefing: CaseBriefing;
  host: { slug: string; name: string; shortName: string; role: string; look: CharacterLook | null };
  progress: CaseProgress;
  suspects: CaseSuspect[];
  evidence: CaseEvidence[];
  contradictions: CaseContradiction[];
  timeline: CaseTimelineEvent[];
  hiddenTimelineEvents: number;
  /** The 3D house board: rooms, what was found in each, and the suspects' pieces. */
  house: CaseHouse;
  /** Set while the case is open. */
  accusation: AccusationForm | null;
  /** Set once the accusation is in. */
  result: CaseResult | null;
  /** When access tokens and the case code for this investigation stop working (ISO 8601). */
  accessExpiresAt: string;
}

export interface CallSummary {
  id: string;
  number: number;
  startedAt: string;
  durationSeconds: number | null;
  status: CallSessionStatus;
  charactersSpokenTo: string[];
  discoveries: string[];
  turns: number;
}

export interface TranscriptLine {
  speaker: 'player' | 'character' | 'system';
  name: string;
  content: string;
  interrupted: boolean;
  at: string;
}

export interface CallTranscript {
  call: CallSummary;
  lines: TranscriptLine[];
}

export interface AccessGranted {
  token: string;
  investigationId: string;
  /** When the token stops working: the investigation's expiry (ISO 8601). */
  accessExpiresAt: string;
}

/** Public preview of the published story, for the landing page (`GET /api/story`). No case data. */
export interface StoryPreview {
  title: string;
  description: string;
  summary: string;
  victim: string;
  /** The briefing a new detective reads before meeting the suspects. Public from the start. Optional while an older server is live. */
  story?: { victimName: string; victimAge: number; victimDescription: string; date: string; location: string; background: string[] };
  hostName: string;
  host: { name: string; role: string; look: CharacterLook | null };
  suspects: { slug: string; name: string; shortName: string; role: string; initialStatement: string; look: CharacterLook | null }[];
  /** The board as a new detective sees it: every room's clues still to find. */
  house: CaseHouse;
}
