import type { InvestigationStatus } from '@mystery-inc/shared';
import type { StoryBook, StoryTruth } from '../story/story-book.js';

export interface InvestigationState {
  id: string;
  playerId: string;
  storyTemplateId: string;
  status: InvestigationStatus;
  caseCode: string;
  discovered: string[];
  hintsUsed: number;
  /** An accusation the caller is part way through telling the inspector, or null. */
  pendingAccusation?: PendingAccusation | null;
}

/** Where a spoken accusation has got to. It belongs to one call: a later call starts fresh. */
export interface PendingAccusation {
  callSessionId: string;
  /** What the inspector asked last: who, why, how, when, or "shall I make the arrest?". */
  step: 'who' | 'why' | 'how' | 'when' | 'confirm';
  culprit: string | null;
  motive: string | null;
  method: string | null;
  time: string | null;
  /** The caller's own words, kept as the accusation's explanation. */
  said: string[];
}

export interface MemoryTurn {
  speaker: 'player' | 'character';
  content: string;
}

/** Game state the orchestrator reads and writes. MongoDB in production, in memory in tests. */
export interface GameStore {
  investigation(id: string): Promise<InvestigationState | null>;
  /** Adds keys (idempotent) and records one `discovery` event per new key. */
  addDiscoveries(input: { investigationId: string; callSessionId: string; characterSlug: string; keys: string[] }): Promise<void>;
  /** The last `limit` turns with this character in this investigation, across calls, oldest first. */
  recentTurns(input: { investigationId: string; characterId: string; limit: number }): Promise<MemoryTurn[]>;
  setActiveCharacter(input: { callSessionId: string; investigationId: string; characterId: string }): Promise<void>;
  useHint(investigationId: string): Promise<void>;
  /** The player asked to start over: closes an active investigation so their next call opens a new one. */
  abandon(investigationId: string): Promise<void>;
  /** Saves (or with null, clears) the accusation the caller is part way through. */
  setPendingAccusation(investigationId: string, pending: PendingAccusation | null): Promise<void>;
}

/** Published stories, built into StoryBooks and cached (stories never change once published). */
export interface StoryCatalog {
  book(storyTemplateId: string): Promise<StoryBook | null>;
  truth(storyTemplateId: string): Promise<StoryTruth | null>;
  /** The story new calls start on, or null before one is published. */
  published(): Promise<StoryBook | null>;
}

export const GAME_STORE = Symbol('GAME_STORE');
export const STORY_CATALOG = Symbol('STORY_CATALOG');
