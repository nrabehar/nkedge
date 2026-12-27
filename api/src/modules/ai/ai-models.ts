import { z } from 'zod';

import { HttpUnreachable, parseJsonText, sendHttp } from '@core/http';
import { AiCallError, type AiKind } from './ai-types';

const OPENAI_URL = 'https://api.openai.com/v1';
const ANTHROPIC_MODELS_URL = 'https://api.anthropic.com/v1/models';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const ANTHROPIC_VERSION = '2023-06-01';
const TIMEOUT_MS = 20_000;

export interface ModelsTarget {
  kind: AiKind;
  baseUrl: string | null;
  apiKey: string;
}

const listed = z.object({ data: z.array(z.object({ id: z.string() })) });

const geminiListed = z.object({
  models: z.array(
    z.object({
      name: z.string(),
      supportedGenerationMethods: z.array(z.string()).default([]),
    }),
  ),
});

const NOT_A_READER =
  /embed|tts|whisper|audio|image|imagen|banana|dall-e|veo|video|sora|lyria|transcri|moderation|rerank|guard|robotics|computer-use|\blive\b/i;

export const readsText = (model: string): boolean => !NOT_A_READER.test(model);

interface Lookup {
  url: string;
  headers: Record<string, string>;
  read: (payload: unknown) => string[];
}

const lookupOf = (target: ModelsTarget): Lookup => {
  if (target.kind === 'gemini')
    return {
      url: GEMINI_URL,
      headers: { 'x-goog-api-key': target.apiKey },
      read: (payload) =>
        geminiListed
          .parse(payload)
          .models.filter((model) =>
            model.supportedGenerationMethods.includes('generateContent'),
          )
          .map((model) => model.name.replace(/^models\//, '')),
    };
  if (target.kind === 'anthropic')
    return {
      url: ANTHROPIC_MODELS_URL,
      headers: {
        'x-api-key': target.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      read: (payload) => listed.parse(payload).data.map((model) => model.id),
    };
  return {
    url: `${(target.baseUrl ?? OPENAI_URL).replace(/\/+$/, '')}/models`,
    headers: { authorization: `Bearer ${target.apiKey}` },
    read: (payload) => listed.parse(payload).data.map((model) => model.id),
  };
};

export const listModels = async (target: ModelsTarget): Promise<string[]> => {
  const lookup = lookupOf(target);
  let reply;
  try {
    reply = await sendHttp({
      url: lookup.url,
      headers: lookup.headers,
      timeoutMs: TIMEOUT_MS,
      attempts: 1,
    });
  } catch (error) {
    if (error instanceof HttpUnreachable)
      throw new AiCallError('unavailable', error.message);
    throw error;
  }
  if (reply.status === 401 || reply.status === 403)
    throw new AiCallError('auth', `HTTP ${reply.status}`);
  if (reply.status < 200 || reply.status >= 300)
    throw new AiCallError('invalid', `HTTP ${reply.status}`);
  try {
    return [
      ...new Set(lookup.read(parseJsonText(reply.text)).filter(readsText)),
    ].toSorted();
  } catch {
    throw new AiCallError('invalid', 'unexpected reply shape');
  }
};
