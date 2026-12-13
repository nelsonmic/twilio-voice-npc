// The LLM port (spec _root/0002). Game code depends on this interface only; the adapter is
// picked from LLM_PROVIDER at startup. The backend owns every fact: a request carries the
// character's allowed knowledge, and the reply is only words, never game state.

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  /** Stable persona and rules first, so a provider can cache it. */
  system: string;
  /** Alternating turns, oldest first, starting with the player. */
  messages: LlmMessage[];
  /**
   * Instructions for this reply only (what the backend unlocked, a hint to give). Sent after the
   * last message as an operator note, so the cached system prompt and history stay unchanged.
   */
  turnInstruction?: string;
  maxOutputTokens: number;
  signal: AbortSignal;
  /**
   * Plain hints for the mock adapter, which has no model to read the prompt with. Real adapters
   * ignore them. `speaker` is who answers; `reveal` lists facts this reply is allowed to state.
   */
  mock?: { speaker: string; reveal?: string[]; deflect?: string };
}

export type LlmChunk = { type: 'text'; text: string } | { type: 'usage'; inputTokens: number; outputTokens: number };

export interface LlmClient {
  /** Provider name for logs and the cost record ("mock", "anthropic", "openai", "openrouter"). */
  readonly provider: string;
  readonly model: string;
  /** Streams the reply. Must stop promptly when `signal` aborts. Throws on provider failure. */
  stream(request: LlmRequest): AsyncIterable<LlmChunk>;
}

export const LLM_CLIENT = Symbol('LLM_CLIENT');
