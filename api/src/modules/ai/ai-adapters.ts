import { z } from 'zod';

import {
  HttpUnreachable,
  parseJsonText,
  retryAfterMs,
  sendHttp,
  type HttpReply,
} from '@core/http';
import {
  AiCallError,
  type AiReply,
  type AiRequest,
  type AiTarget,
} from './ai-types';

const TIMEOUT_MS = 60_000;
const OPENAI_URL = 'https://api.openai.com/v1';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const ANTHROPIC_VERSION = '2023-06-01';

interface Exchange {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  read: (payload: unknown) => AiReply;
}

const openAiReply = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }) }))
    .min(1),
  usage: z
    .object({ prompt_tokens: z.number(), completion_tokens: z.number() })
    .optional(),
});

const anthropicReply = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }),
});

const geminiReply = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })),
        }),
      }),
    )
    .min(1),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
    })
    .optional(),
});

const openAiExchange = (target: AiTarget, request: AiRequest): Exchange => ({
  url: `${(target.baseUrl ?? OPENAI_URL).replace(/\/+$/, '')}/chat/completions`,
  headers: { authorization: `Bearer ${target.apiKey}` },
  body: {
    model: target.model,
    temperature: 0,
    max_tokens: request.maxTokens,
    messages: [
      { role: 'system', content: request.system },
      { role: 'user', content: request.prompt },
    ],
    ...(request.json ? { response_format: { type: 'json_object' } } : {}),
  },
  read: (payload) => {
    const reply = openAiReply.parse(payload);
    return {
      text: reply.choices[0]?.message.content ?? '',
      inputTokens: reply.usage?.prompt_tokens ?? 0,
      outputTokens: reply.usage?.completion_tokens ?? 0,
    };
  },
});

const anthropicExchange = (target: AiTarget, request: AiRequest): Exchange => ({
  url: target.baseUrl ?? ANTHROPIC_URL,
  headers: {
    'x-api-key': target.apiKey,
    'anthropic-version': ANTHROPIC_VERSION,
  },
  body: {
    model: target.model,
    temperature: 0,
    max_tokens: request.maxTokens,
    system: request.system,
    messages: [{ role: 'user', content: request.prompt }],
  },
  read: (payload) => {
    const reply = anthropicReply.parse(payload);
    return {
      text: reply.content.map((part) => part.text ?? '').join(''),
      inputTokens: reply.usage.input_tokens,
      outputTokens: reply.usage.output_tokens,
    };
  },
});

const geminiExchange = (target: AiTarget, request: AiRequest): Exchange => ({
  url: `${target.baseUrl ?? GEMINI_URL}/${encodeURIComponent(target.model)}:generateContent`,
  headers: { 'x-goog-api-key': target.apiKey },
  body: {
    systemInstruction: { parts: [{ text: request.system }] },
    contents: [{ role: 'user', parts: [{ text: request.prompt }] }],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: request.maxTokens,
      ...(request.json ? { responseMimeType: 'application/json' } : {}),
    },
  },
  read: (payload) => {
    const reply = geminiReply.parse(payload);
    return {
      text:
        reply.candidates[0]?.content.parts
          .map((part) => part.text ?? '')
          .join('') ?? '',
      inputTokens: reply.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: reply.usageMetadata?.candidatesTokenCount ?? 0,
    };
  },
});

const EXCHANGES = {
  openai: openAiExchange,
  anthropic: anthropicExchange,
  gemini: geminiExchange,
} as const;

const failureOf = (reply: HttpReply): AiCallError => {
  const detail = `HTTP ${reply.status}`;
  if (reply.status === 429) {
    return new AiCallError('rate_limited', detail, retryAfterMs(reply.headers));
  }
  if (reply.status === 401 || reply.status === 403) {
    return new AiCallError('auth', detail);
  }
  if (reply.status >= 500) return new AiCallError('unavailable', detail);
  return new AiCallError('invalid', `${detail} ${reply.text.slice(0, 200)}`);
};

export const callProvider = async (
  target: AiTarget,
  request: AiRequest,
  signal?: AbortSignal,
): Promise<AiReply> => {
  const exchange = EXCHANGES[target.kind](target, request);
  let reply: HttpReply;
  try {
    reply = await sendHttp({
      url: exchange.url,
      method: 'POST',
      headers: { 'content-type': 'application/json', ...exchange.headers },
      body: JSON.stringify(exchange.body),
      timeoutMs: TIMEOUT_MS,
      attempts: 1,
      retryRateLimited: false,
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw new AiCallError('cancelled', 'cancelled');
    if (error instanceof HttpUnreachable) {
      throw new AiCallError('unavailable', error.message);
    }
    throw error;
  }
  if (reply.status < 200 || reply.status >= 300) throw failureOf(reply);
  const payload = parseJsonText(reply.text);
  try {
    return exchange.read(payload);
  } catch {
    throw new AiCallError('invalid', 'unexpected reply shape');
  }
};
