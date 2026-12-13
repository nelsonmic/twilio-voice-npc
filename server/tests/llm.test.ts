import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createOpenRouterLlmClient, OPENROUTER_DEFAULT_MODEL } from '../src/infrastructure/llm/openrouter-llm.js';
import { createLlmClient } from '../src/infrastructure/vendors.module.js';
import { testConfig } from './helpers.js';

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
  });

/** A stand in for OpenRouter: records the request and streams two words plus usage. */
async function fakeOpenRouter() {
  const seen: { path?: string; auth?: string; body?: Record<string, unknown> } = {};
  const server = createServer(async (req, res) => {
    seen.path = req.url;
    seen.auth = req.headers.authorization;
    seen.body = JSON.parse(await readBody(req));
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (o: unknown) => res.write(`data: ${JSON.stringify(o)}\n\n`);
    const base = { id: 'x', object: 'chat.completion.chunk', created: 0, model: 'm' };
    send({ ...base, choices: [{ index: 0, delta: { role: 'assistant', content: 'Good ' } }] });
    send({ ...base, choices: [{ index: 0, delta: { content: 'evening.' }, finish_reason: 'stop' }] });
    send({ ...base, choices: [], usage: { prompt_tokens: 120, completion_tokens: 4, total_tokens: 124 } });
    res.end('data: [DONE]\n\n');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  return { url, seen, close: () => new Promise<void>((r) => server.close(() => r())) };
}

test('openrouter client sends an OpenAI style request with routing and token cap, and streams text and usage', async () => {
  const fake = await fakeOpenRouter();
  try {
    const client = createOpenRouterLlmClient('test-key', 'some/model', 0.5, 'low', 3000, fake.url);
    assert.equal(client.provider, 'openrouter');
    const chunks = [];
    for await (const chunk of client.stream({
      system: 'You are the butler.',
      messages: [{ role: 'user', content: 'Where were you?' }],
      turnInstruction: 'Stay calm.',
      maxOutputTokens: 200,
      signal: new AbortController().signal,
    }))
      chunks.push(chunk);

    assert.equal(fake.seen.path, '/api/v1/chat/completions');
    assert.equal(fake.seen.auth, 'Bearer test-key');
    const body = fake.seen.body!;
    assert.equal(body.model, 'some/model');
    assert.equal(body.stream, true);
    assert.equal(body.temperature, 0.5);
    assert.equal(body.max_tokens, 200);
    assert.equal(body.max_completion_tokens, undefined);
    assert.deepEqual(body.provider, { sort: 'latency' });
    assert.deepEqual(body.reasoning, { effort: 'low', exclude: true });
    assert.deepEqual(body.messages, [
      { role: 'system', content: 'You are the butler.' },
      { role: 'user', content: 'Where were you?' },
      { role: 'system', content: 'Stay calm.' },
    ]);
    assert.deepEqual(chunks, [
      { type: 'text', text: 'Good ' },
      { type: 'text', text: 'evening.' },
      { type: 'usage', inputTokens: 120, outputTokens: 4 },
    ]);
  } finally {
    await fake.close();
  }
});

test('LLM_PROVIDER=openrouter picks OpenRouter with its key, and the mock (with a warning) without it', () => {
  const withKey = testConfig({ LLM_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'sk-or-test' });
  const client = createLlmClient(withKey.env);
  assert.equal(client.provider, 'openrouter');
  assert.equal(client.model, OPENROUTER_DEFAULT_MODEL);
  assert.equal(createLlmClient(testConfig({ LLM_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'sk-or-test', LLM_MODEL: 'meta-llama/llama-3.3-70b-instruct' }).env).model, 'meta-llama/llama-3.3-70b-instruct');

  const noKey = testConfig({ LLM_PROVIDER: 'openrouter' });
  assert.equal(createLlmClient(noKey.env).provider, 'mock');
  assert.ok(noKey.warnings.some((w) => w.includes('OPENROUTER_API_KEY')));
});
