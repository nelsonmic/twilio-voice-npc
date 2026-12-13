import type { LlmChunk, LlmClient, LlmRequest } from './llm.port.js';

/**
 * Deterministic stand-in for a real model: free, offline and testable. It answers from the
 * hints the orchestrator passes (`request.mock`), so a call through the mock still reveals
 * exactly the facts the backend unlocked and nothing else.
 */
export class MockLlmClient implements LlmClient {
  readonly provider = 'mock';
  readonly model = 'mock-1';

  constructor(private readonly delayMs = 0) {}

  async *stream(request: LlmRequest): AsyncIterable<LlmChunk> {
    const text = this.compose(request);
    const words = text.split(' ');
    for (const [index, word] of words.entries()) {
      if (request.signal.aborted) return;
      if (this.delayMs) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
      yield { type: 'text', text: index === words.length - 1 ? word : `${word} ` };
    }
    const inputTokens = Math.ceil((request.system.length + request.messages.reduce((n, m) => n + m.content.length, 0)) / 4);
    yield { type: 'usage', inputTokens, outputTokens: Math.ceil(text.length / 4) };
  }

  private compose(request: LlmRequest): string {
    const hints = request.mock;
    const last = [...request.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    if (hints?.reveal?.length) return hints.reveal.join(' ');
    if (hints?.deflect) return hints.deflect;
    const echo = last.length > 60 ? `${last.slice(0, 57)}...` : last;
    return `${hints?.speaker ?? 'I'} hears you ask "${echo}" and gives nothing away.`;
  }
}
