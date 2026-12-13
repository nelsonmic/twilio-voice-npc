// Conversation Relay WebSocket protocol, per
// https://www.twilio.com/docs/voice/conversationrelay/websocket-messages
// Inbound: setup, prompt, interrupt, dtmf, info, error. Outbound: text, config, end (and play, digits, language).

export interface SetupMessage {
  type: 'setup';
  sessionId: string;
  callSid: string;
  accountSid?: string;
  from?: string;
  to?: string;
  direction?: string;
  callStatus?: string;
  customParameters?: Record<string, string>;
  /** Present when applicationReconnect="true": 'initial' or 'reconnect'. */
  connectionType?: 'initial' | 'reconnect';
  reconnectAttempt?: number;
}

export interface PromptMessage {
  type: 'prompt';
  voicePrompt: string;
  lang?: string;
  last: boolean;
}

export interface InterruptMessage {
  type: 'interrupt';
  utteranceUntilInterrupt: string;
  durationUntilInterruptMs: number;
}

export interface DtmfMessage {
  type: 'dtmf';
  digit: string;
}

export interface InfoMessage {
  type: 'info';
  name?: string;
  value?: unknown;
}

export interface ErrorMessage {
  type: 'error';
  description: string;
}

export type InboundRelayMessage = SetupMessage | PromptMessage | InterruptMessage | DtmfMessage | InfoMessage | ErrorMessage;

export type OutboundRelayMessage =
  | { type: 'text'; token: string; last: boolean; interruptible?: boolean; preemptible?: boolean; lang?: string }
  | { type: 'config'; language?: Record<string, unknown> | Record<string, unknown>[]; session?: Record<string, unknown> }
  | { type: 'end'; handoffData?: string };

const INBOUND_TYPES = new Set(['setup', 'prompt', 'interrupt', 'dtmf', 'info', 'error']);

export function parseInbound(raw: string): InboundRelayMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const type = (data as { type?: unknown }).type;
  if (typeof type !== 'string' || !INBOUND_TYPES.has(type)) return null;
  return data as InboundRelayMessage;
}

export const textToken = (token: string, last = false): OutboundRelayMessage => ({ type: 'text', token, last });

/**
 * Primary voice switch (PRD 4.3): change the TTS voice inside the live session.
 * Omitted settings keep their current values.
 */
export const voiceConfig = (voice: { ttsProvider: string; voice: string; language: string }): OutboundRelayMessage => ({
  type: 'config',
  language: { code: voice.language, ttsProvider: voice.ttsProvider, voice: voice.voice },
});

/** Ends the relay session; the <Connect action> handler then hangs up. */
export const endSession = (): OutboundRelayMessage => ({ type: 'end' });

/** Fallback voice switch: end the session; the <Connect action> handler reconnects in the next voice. */
export const endWithHandoff = (data: Record<string, unknown>): OutboundRelayMessage => ({
  type: 'end',
  handoffData: JSON.stringify(data),
});
