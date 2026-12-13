import Anthropic from '@anthropic-ai/sdk';
import type { LlmChunk, LlmClient, LlmRequest } from './llm.port.js';

export const ANTHROPIC_DEFAULT_MODEL = 'claude-opus-5-5';

/**
 * Claude through the official SDK. Current models reject sampling parameters, so
 * LLM_TEMPERATURE is not sent; reply depth is set with effort instead. Refusals fall back
 * server side (`fallbacks: "default"`), so a declined turn is still answered.
 */
export class AnthropicLlmClient implements LlmClient {
  readonly provider = 'anthropic';
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string = ANTHROPIC_DEFAULT_MODEL,
    private readonly effort: 'low' | 'medium' | 'high' = 'low',
    timeoutMs = 8000,
  ) {
    // Retries would only add silence on a live call; the orchestrator answers with a fallback line instead.
    this.client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  }

  async *stream(request: LlmRequest): AsyncIterable<LlmChunk> {
    const stream = this.client.beta.messages.stream(
      {
        model: this.model,
        max_tokens: request.maxOutputTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: this.effort },
        system: [{ type: 'text', text: request.system, cache_control: { type: 'ephemeral' } }],
        messages: [
          ...request.messages.map((m) => ({ role: m.role, content: m.content })),
          ...(request.turnInstruction ? [{ role: 'system' as const, content: request.turnInstruction }] : []),
        ],
      },
      { signal: request.signal },
    );
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield { type: 'text', text: event.delta.text };
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') throw new Error('the model declined this turn');
    yield {
      type: 'usage',
      inputTokens: final.usage.input_tokens + (final.usage.cache_read_input_tokens ?? 0) + (final.usage.cache_creation_input_tokens ?? 0),
      outputTokens: final.usage.output_tokens,
    };
  }
}
