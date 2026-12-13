import type { VoiceConfig } from '@mystery-inc/shared';

export interface CharacterRef {
  id: string;
  slug: string;
  name: string;
  voice: VoiceConfig;
}

export type StartCallResult =
  | {
      kind: 'ok';
      callSessionId: string;
      investigationId: string;
      storyTemplateId: string;
      host: CharacterRef;
      relayToken: string;
      isNewPlayer: boolean;
      /** Withheld caller ID: the case code is read out so they can open the website. */
      anonymous: boolean;
      caseCode: string;
      /** 1 on the first call of this investigation. */
      callNumber: number;
      discovered: string[];
      /** Twilio retried the incoming webhook for a call already in progress. */
      retry: boolean;
    }
  | { kind: 'busy' }
  /** LIMIT_CALLS_PER_PLAYER_PER_DAY reached. */
  | { kind: 'player-daily' }
  | { kind: 'no-story' };

export interface RelaySession {
  callSessionId: string;
  investigationId: string;
  twilioCallSid: string;
  activeCharacter: CharacterRef;
}

/** Persistence used by the voice module. MongoDB in production, in-memory in tests. */
export interface VoiceStore {
  ping(): Promise<void>;
  startCall(input: { callSid: string; from: string | undefined; maxCallMinutes: number; investigationDays: number; callsPerDay: number; now: Date }): Promise<StartCallResult>;
  /** Calls holding the live lock right now, across all players. */
  liveCallCount(): Promise<number>;
  /** Resolves a relay WebSocket token to its call session while the call is ringing or live. */
  findRelaySession(relayToken: string): Promise<RelaySession | null>;
  markLive(callSessionId: string, relaySessionId: string): Promise<void>;
  recordTurn(input: {
    callSessionId: string;
    investigationId: string;
    characterId: string | null;
    speaker: 'player' | 'character' | 'system';
    content: string;
    interrupted?: boolean;
  }): Promise<void>;
  /**
   * Handoff fallback (PRD 4.3): validates the character belongs to the call's investigation,
   * makes it active and issues a fresh relay token. Null when the switch is not allowed.
   */
  prepareHandoff(input: { callSid: string; characterId: string }): Promise<{ character: CharacterRef; relayToken: string } | null>;
  /** Ends the session and releases the active-call lock. Idempotent. */
  endCall(input: { callSid: string; status: 'ended' | 'failed'; reason: string; durationSeconds?: number }): Promise<void>;
}
