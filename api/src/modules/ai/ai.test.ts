import { afterEach, describe, expect, it, vi } from 'vitest';

import { callProvider } from './ai-adapters';
import { limitReached, readAiLimits, strictestLimits } from './ai-limits';
import { isEligible } from './ai-pool.service';
import type { AiRequest } from './ai-types';

const REQUEST: AiRequest = {
  system: 's',
  prompt: 'p',
  maxTokens: 50,
  json: true,
};
const USAGE = {
  minuteRequests: 0,
  minuteTokens: 0,
  dayRequests: 0,
  dayTokens: 0,
};

const reply = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) => new Response(JSON.stringify(body), { status, headers });

afterEach(() => vi.restoreAllMocks());

describe('ai limits', () => {
  it('detects when the next call would exceed a window', () => {
    expect(
      limitReached(
        { ...USAGE, minuteRequests: 9 },
        { requestsPerMinute: 10 },
        0,
      ),
    ).toBe(false);
    expect(
      limitReached(
        { ...USAGE, minuteRequests: 10 },
        { requestsPerMinute: 10 },
        0,
      ),
    ).toBe(true);
    expect(
      limitReached({ ...USAGE, dayTokens: 900 }, { tokensPerDay: 1000 }, 200),
    ).toBe(true);
  });

  it('applies the strictest limit of keys sharing one account', () => {
    expect(
      strictestLimits([
        { requestsPerMinute: 30 },
        { requestsPerMinute: 10, tokensPerDay: 5 },
      ]),
    ).toEqual({
      requestsPerMinute: 10,
      tokensPerMinute: undefined,
      requestsPerDay: undefined,
      tokensPerDay: 5,
    });
  });

  it('ignores broken stored limits', () => {
    expect(readAiLimits({ requestsPerMinute: -3 })).toEqual({});
  });
});

describe('provider adapters', () => {
  it('speaks the OpenAI compatible chat format', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      reply(200, {
        choices: [{ message: { content: '{"ok":true}' } }],
        usage: { prompt_tokens: 12, completion_tokens: 3 },
      }),
    );
    const result = await callProvider(
      {
        kind: 'openai',
        baseUrl: 'https://api.groq.com/openai/v1/',
        model: 'm',
        apiKey: 'k',
      },
      REQUEST,
    );
    expect(result).toEqual({
      text: '{"ok":true}',
      inputTokens: 12,
      outputTokens: 3,
    });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    const body: unknown =
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    expect(body).toMatchObject({
      response_format: { type: 'json_object' },
      temperature: 0,
    });
  });

  it('speaks the Anthropic messages format', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      reply(200, {
        content: [{ type: 'text', text: 'hi' }],
        usage: { input_tokens: 5, output_tokens: 1 },
      }),
    );
    const result = await callProvider(
      { kind: 'anthropic', baseUrl: null, model: 'm', apiKey: 'k' },
      REQUEST,
    );
    expect(result.text).toBe('hi');
  });

  it('speaks the Gemini format', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      reply(200, {
        candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }],
        usageMetadata: { promptTokenCount: 4, candidatesTokenCount: 2 },
      }),
    );
    const result = await callProvider(
      { kind: 'gemini', baseUrl: null, model: 'gemini-x', apiKey: 'k' },
      REQUEST,
    );
    expect(result).toEqual({ text: 'ab', inputTokens: 4, outputTokens: 2 });
  });

  it('classifies failures so the pool can react', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      reply(429, {}, { 'retry-after': '7' }),
    );
    await expect(
      callProvider(
        { kind: 'openai', baseUrl: null, model: 'm', apiKey: 'k' },
        REQUEST,
      ),
    ).rejects.toMatchObject({ failure: 'rate_limited', retryAfterMs: 7000 });
  });
});

describe('ai pool eligibility', () => {
  const now = Date.parse('2026-12-27T00:00:00Z');

  it('skips a provider that is cooling down', () => {
    expect(isEligible(new Date(now + 1000), USAGE, {}, 100, now)).toBe(false);
    expect(isEligible(new Date(now - 1000), USAGE, {}, 100, now)).toBe(true);
  });

  it('skips a provider whose account budget is spent', () => {
    const spent = { ...USAGE, minuteRequests: 1 };
    expect(isEligible(null, spent, { requestsPerMinute: 1 }, 0, now)).toBe(
      false,
    );
    expect(isEligible(null, spent, { requestsPerMinute: 2 }, 0, now)).toBe(
      true,
    );
  });
});
