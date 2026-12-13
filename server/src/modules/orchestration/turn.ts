import type { CharacterRef } from '../voice/store.js';

export interface TurnContext {
  callSessionId: string;
  investigationId: string;
  /** Who is on the line when the player spoke. */
  character: CharacterRef;
  utterance: string;
  /** What was last said to the player, for "say that again". */
  lastReply: string;
  /** Aborted when the caller interrupts or a newer prompt arrives. Stop when it fires. */
  signal: AbortSignal;
}

/**
 * What the relay socket should do, in order. `switch` changes the voice on the line before the
 * text that follows; `hangup` ends the call once the text before it has been spoken.
 */
export type TurnEvent = { type: 'text'; text: string } | { type: 'switch'; character: CharacterRef } | { type: 'hangup' };

/** Answers one player turn (PRD 15.4). The orchestrator implements it; tests script it. */
export interface TurnHandler {
  handle(ctx: TurnContext): AsyncIterable<TurnEvent>;
}

export const TURN_HANDLER = Symbol('TURN_HANDLER');
