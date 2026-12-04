import { describe, expect, it } from 'vitest';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { loadConfig } from '../src/config.js';
import { openAiCompatible, REASONING_ALLOWANCE, retryAfterMs } from '../src/modules/ai/llm.js';

/** A stand-in for fetch that answers from a list and records each request body. */
function fakeFetch(answers: Array<{ status: number; body: unknown; headers?: Record<string, string> }>) {
  const sent: Array<Record<string, unknown>> = [];
  const impl = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string));
    const a = answers.shift()!;
    return new Response(JSON.stringify(a.body), { status: a.status, headers: a.headers });
  }) as unknown as typeof fetch;
  return { impl, sent };
}
const ok = (text: string) => ({ status: 200, body: { choices: [{ message: { content: text } }], model: 'm' } });
const ask = [{ role: 'user' as const, content: 'hi' }];

describe('the LLM client', () => {
  it('gives reasoning models (gpt-oss) a low effort and room to think, and leaves other models alone', async () => {
    const r = fakeFetch([ok('Hello!')]);
    await openAiCompatible('groq', 'https://x', 'k', 'openai/gpt-oss-120b', r.impl).complete(ask, { temperature: 0.7, maxTokens: 180 });
    expect(r.sent[0]).toMatchObject({ reasoning_effort: 'low', max_tokens: 180 + REASONING_ALLOWANCE });

    const p = fakeFetch([ok('Hello!')]);
    await openAiCompatible('deepseek', 'https://x', 'k', 'deepseek-flash', p.impl).complete(ask, { temperature: 0.7, maxTokens: 180 });
    expect(p.sent[0]!.max_tokens).toBe(180);
    expect(p.sent[0]).not.toHaveProperty('reasoning_effort');
  });

  it("turns Gemini Flash's thinking off for faster replies, and leaves Pro models (which can't) alone", async () => {
    const pro = fakeFetch([ok('Hello!')]);
    await openAiCompatible('gemini', 'https://x', 'k', 'gemini-2.5-pro', pro.impl).complete(ask, { temperature: 0.7, maxTokens: 180 });
    expect(pro.sent[0]).not.toHaveProperty('reasoning_effort');
    for (const model of ['gemini-3.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite']) {
      const p = fakeFetch([ok('Hello!')]);
      await openAiCompatible('gemini', 'https://x', 'k', model, p.impl).complete(ask, { temperature: 0.7, maxTokens: 180 });
      expect(p.sent[0]).toMatchObject({ reasoning_effort: 'none', max_tokens: 180 });
    }
  });

  it('waits once when rate-limited for a moment, instead of giving up on the provider', async () => {
    const r = fakeFetch([{ status: 429, body: { error: { message: 'Rate limit reached. Please try again in 20ms.' } } }, ok('Back again')]);
    const out = await openAiCompatible('groq', 'https://x', 'k', 'llama', r.impl).complete(ask, { temperature: 0.7, maxTokens: 100 });
    expect(out.text).toBe('Back again');
    expect(r.sent).toHaveLength(2);

    // A long wait is left to the next provider.
    const slow = fakeFetch([{ status: 429, body: { error: { message: 'Please try again in 2m10s.' } } }]);
    await expect(openAiCompatible('groq', 'https://x', 'k', 'llama', slow.impl).complete(ask, { temperature: 0.7, maxTokens: 100 })).rejects.toThrow(/429/);
  });

  it('reads how long to wait from Retry-After or the message', () => {
    expect(retryAfterMs('2', '')).toBe(2000);
    expect(retryAfterMs(null, 'Please try again in 1.5s.')).toBe(1500);
    expect(retryAfterMs(null, 'try again in 340ms')).toBe(340);
    expect(retryAfterMs(null, 'slow down')).toBeNull();
    expect(retryAfterMs(null, 'Quota exceeded (per day). Please retry in 17h38m25.002943287s.')).toBe(63_505_003);
    expect(retryAfterMs(null, 'Please try again in 2m10s.')).toBe(130_000);
  });

  it('skips a provider that is out of quota for a while, instead of asking it before every reply', async () => {
    const daily = { status: 429, body: { error: { message: 'Generate content requests per day limit exceeded on Free Tier. Please retry in 17h38m25s.' } } };
    const r = fakeFetch([daily, ok('Back tomorrow')]);
    const gemini = openAiCompatible('gemini', 'https://x', 'k', 'gemini-3.5-flash', r.impl);
    await expect(gemini.complete(ask, { temperature: 0.7, maxTokens: 100 })).rejects.toThrow(/429/);
    // The next reply goes straight to the next provider: no request is sent.
    await expect(gemini.complete(ask, { temperature: 0.7, maxTokens: 100 })).rejects.toThrow(/out of quota/);
    expect(r.sent).toHaveLength(1);
  });
});

describe('the provider order', () => {
  const base = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://x@localhost/x',
    CORE_JWT_PRIVATE_KEY: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    CORE_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    INTERNAL_SERVICE_KEY: 'test-internal-service-key-0123456789abcdef',
  };

  it('tries Gemini 3.5 Flash first, then Groq, then DeepSeek, whichever have keys', () => {
    const c = loadConfig({ ...base, GROQ_API_KEY: 'g', GEMINI_API_KEY: 'm', DEEPSEEK_API_KEY: 'd' });
    expect(c.llm.providers).toEqual(['gemini', 'groq', 'deepseek', 'mock']);
    expect(c.llm.geminiModel).toBe('gemini-3.5-flash');
    expect(loadConfig({ ...base, GROQ_API_KEY: 'g' }).llm.providers).toEqual(['groq', 'mock']);
  });

  it('keeps an explicit LLM_PROVIDERS order', () => {
    expect(loadConfig({ ...base, GEMINI_API_KEY: 'm', GROQ_API_KEY: 'g', LLM_PROVIDERS: 'groq,gemini' }).llm.providers).toEqual(['groq', 'gemini']);
  });
});
