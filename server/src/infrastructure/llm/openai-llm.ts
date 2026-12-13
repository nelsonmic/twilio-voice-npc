import OpenAI from 'openai';
import type { LlmChunk, LlmClient, LlmRequest } from './llm.port.js';

export const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';

/** For services that speak the OpenAI Chat Completions API at another address (OpenRouter). */
export interface OpenAiCompatibleOptions {
  /** Name for logs and the cost record. Defaults to "openai". */
  provider?: string;
  baseURL?: string;
  /** OpenAI takes max_completion_tokens; most compatible services read max_tokens. */
  tokenParam?: 'max_completion_tokens' | 'max_tokens';
  /** Provider specific request fields, sent as they are. */
  extraBody?: Record<string, unknown>;
}

/** OpenAI Chat Completions through the official SDK, streamed, with usage on the last chunk. */
export class OpenAiLlmClient implements LlmClient {
  readonly provider: string;
  private readonly client: OpenAI;
  private readonly tokenParam: 'max_completion_tokens' | 'max_tokens';
  private readonly extraBody: Record<string, unknown>;

  constructor(
    apiKey: string,
    readonly model: string = OPENAI_DEFAULT_MODEL,
    private readonly temperature = 0.7,
    timeoutMs = 8000,
    options: OpenAiCompatibleOptions = {},
  ) {
    this.provider = options.provider ?? 'openai';
    this.tokenParam = options.tokenParam ?? 'max_completion_tokens';
    this.extraBody = options.extraBody ?? {};
    this.client = new OpenAI({ apiKey, baseURL: options.baseURL, timeout: timeoutMs, maxRetries: 0 });
  }

  async *stream(request: LlmRequest): AsyncIterable<LlmChunk> {
    const body: OpenAI.Chat.ChatCompletionCreateParamsStreaming = {
      ...this.extraBody,
      model: this.model,
      stream: true,
      stream_options: { include_usage: true },
      temperature: this.temperature,
      [this.tokenParam]: request.maxOutputTokens,
      messages: [
        { role: 'system', content: request.system },
        ...request.messages,
        ...(request.turnInstruction ? [{ role: 'system' as const, content: request.turnInstruction }] : []),
      ],
    };
    const stream = await this.client.chat.completions.create(body, { signal: request.signal });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) yield { type: 'text', text };
      if (chunk.usage) yield { type: 'usage', inputTokens: chunk.usage.prompt_tokens, outputTokens: chunk.usage.completion_tokens };
    }
  }
}
