import { OpenAiLlmClient } from './openai-llm.js';

// OpenRouter (spec _root/0002): one key, many hosted models, the OpenAI Chat Completions API.
// The default is an open weights instruct model with no thinking step, so the first spoken
// word comes fast. Change it with LLM_MODEL (any id from openrouter.ai/models).

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const OPENROUTER_DEFAULT_MODEL = 'qwen/qwen3-235b-a22b-2507';

export function createOpenRouterLlmClient(
  apiKey: string,
  model: string = OPENROUTER_DEFAULT_MODEL,
  temperature = 0.7,
  effort: 'low' | 'medium' | 'high' = 'low',
  timeoutMs = 8000,
  baseURL = OPENROUTER_BASE_URL,
): OpenAiLlmClient {
  return new OpenAiLlmClient(apiKey, model, temperature, timeoutMs, {
    provider: 'openrouter',
    baseURL,
    tokenParam: 'max_tokens',
    extraBody: {
      // Route to whichever host of the model answers first: a phone caller hears every delay.
      provider: { sort: 'latency' },
      // Only read by models that think before answering: keep that short and out of the reply.
      reasoning: { effort, exclude: true },
    },
  });
}
