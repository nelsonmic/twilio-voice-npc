import { Global, Module } from '@nestjs/common';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { CLOCK, systemClock } from './clock.js';
import { ANTHROPIC_DEFAULT_MODEL, AnthropicLlmClient } from './llm/anthropic-llm.js';
import { LLM_CLIENT, type LlmClient } from './llm/llm.port.js';
import { MockLlmClient } from './llm/mock-llm.js';
import { OPENAI_DEFAULT_MODEL, OpenAiLlmClient } from './llm/openai-llm.js';
import { createOpenRouterLlmClient, OPENROUTER_DEFAULT_MODEL } from './llm/openrouter-llm.js';
import { MockSmsSender } from './sms/mock-sms.js';
import { SMS_SENDER, type SmsSender } from './sms/sms.port.js';
import { TwilioSmsSender } from './sms/twilio-sms.js';

/** Picks each vendor's adapter from env. A real provider without its key gets the mock (warned at startup). */
export function createLlmClient(env: Env): LlmClient {
  if (env.LLM_PROVIDER === 'anthropic' && env.ANTHROPIC_API_KEY)
    return new AnthropicLlmClient(env.ANTHROPIC_API_KEY, env.LLM_MODEL ?? ANTHROPIC_DEFAULT_MODEL, env.LLM_EFFORT, env.LLM_TIMEOUT_MS);
  if (env.LLM_PROVIDER === 'openai' && env.OPENAI_API_KEY)
    return new OpenAiLlmClient(env.OPENAI_API_KEY, env.LLM_MODEL ?? OPENAI_DEFAULT_MODEL, env.LLM_TEMPERATURE, env.LLM_TIMEOUT_MS);
  if (env.LLM_PROVIDER === 'openrouter' && env.OPENROUTER_API_KEY)
    return createOpenRouterLlmClient(env.OPENROUTER_API_KEY, env.LLM_MODEL ?? OPENROUTER_DEFAULT_MODEL, env.LLM_TEMPERATURE, env.LLM_EFFORT, env.LLM_TIMEOUT_MS);
  return new MockLlmClient();
}

export function createSmsSender(env: Env): SmsSender {
  if (env.SMS_PROVIDER === 'twilio' && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_PHONE_NUMBER)
    return new TwilioSmsSender(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN, env.TWILIO_PHONE_NUMBER);
  return new MockSmsSender();
}

/** Vendor ports. Tests override each token with a mock. */
@Global()
@Module({
  providers: [
    { provide: LLM_CLIENT, inject: [ENV], useFactory: createLlmClient },
    { provide: SMS_SENDER, inject: [ENV], useFactory: createSmsSender },
    { provide: CLOCK, useValue: systemClock },
  ],
  exports: [LLM_CLIENT, SMS_SENDER, CLOCK],
})
export class VendorsModule {}
