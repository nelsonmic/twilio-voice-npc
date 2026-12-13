import twilio from 'twilio';
import type { VoiceConfig } from '@mystery-inc/shared';

export interface RelayTwimlOptions {
  /** wss:// URL of our Conversation Relay endpoint, including the session token. */
  relayUrl: string;
  /** https:// URL Twilio calls when the relay session ends (handoff fallback, PRD 4.3). */
  actionUrl: string;
  voice: VoiceConfig;
  /** Whether the caller can talk over a character (RELAY_INTERRUPTIBLE). */
  interruptible: 'none' | 'dtmf' | 'speech' | 'any';
  /** Speech to text settings (STT_PROVIDER, STT_SPEECH_MODEL); omitted means Twilio's default. */
  transcriptionProvider?: string;
  speechModel?: string;
  welcomeGreeting?: string;
  /** Sent back to us in the relay `setup` message as customParameters. */
  parameters?: Record<string, string>;
}

/** <Connect action><ConversationRelay/></Connect> for one character's voice. */
export function conversationRelayTwiml(opts: RelayTwimlOptions): string {
  const response = new twilio.twiml.VoiceResponse();
  const connect = response.connect({ action: opts.actionUrl });
  const relay = connect.conversationRelay({
    url: opts.relayUrl,
    ttsProvider: opts.voice.ttsProvider,
    voice: opts.voice.voice,
    language: opts.voice.language,
    interruptible: opts.interruptible,
    welcomeGreetingInterruptible: opts.interruptible,
    ...(opts.transcriptionProvider ? { transcriptionProvider: opts.transcriptionProvider } : {}),
    ...(opts.speechModel ? { speechModel: opts.speechModel } : {}),
    ...(opts.welcomeGreeting ? { welcomeGreeting: opts.welcomeGreeting } : {}),
  });
  for (const [name, value] of Object.entries(opts.parameters ?? {})) {
    relay.parameter({ name, value });
  }
  return response.toString();
}

/** Speak a short line and hang up (busy line, missing story, errors). */
export function sayAndHangupTwiml(message: string): string {
  const response = new twilio.twiml.VoiceResponse();
  response.say(message);
  response.hangup();
  return response.toString();
}

export function hangupTwiml(): string {
  const response = new twilio.twiml.VoiceResponse();
  response.hangup();
  return response.toString();
}
