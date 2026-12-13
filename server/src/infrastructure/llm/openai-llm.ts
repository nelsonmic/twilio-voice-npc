import OpenAI from 'openai';
import type { LlmChunk, LlmClient, LlmRequest } from './llm.port.js';

export const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';

/** OpenAI Chat Completions through the official SDK, streamed, with usage on the last chunk. */
export class OpenAiLlmClient implements LlmClient {
  readonly provider = 'openai';
  private readonly client: OpenAI;

  constructor(
    apiKey: string,
    readonly model: string = OPENAI_DEFAULT_MODEL,
    private readonly temperature = 0.7,
    timeoutMs = 8000,
  ) {
    this.client = new OpenAI({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  }

  async *stream(request: LlmRequest): AsyncIterable<LlmChunk> {
    const stream = await this.client.chat.completions.create(
      {
        model: this.model,
        stream: true,
        stream_options: { include_usage: true },
        temperature: this.temperature,
        max_completion_tokens: request.maxOutputTokens,
        messages: [
          { role: 'system', content: request.system },
          ...request.messages,
          ...(request.turnInstruction ? [{ role: 'system' as const, content: request.turnInstruction }] : []),
        ],
      },
      { signal: request.signal },
    );
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) yield { type: 'text', text };
      if (chunk.usage) yield { type: 'usage', inputTokens: chunk.usage.prompt_tokens, outputTokens: chunk.usage.completion_tokens };
    }
  }
}
