import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { kindForStatus, ProviderError } from './provider-error';

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 500;
const MAX_RETRY_AFTER_MS = 10_000;

export interface HttpRequest {
  url: string;
  method?: 'GET' | 'POST' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
}

export interface HttpResponse {
  status: number;
  headers: Headers;
  body: unknown;
}

const isRetryable = (status: number): boolean =>
  status === 429 || status >= 500;

const retryDelay = (headers: Headers, attempt: number): number => {
  const retryAfter = Number(headers.get('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  }
  return BASE_BACKOFF_MS * 2 ** attempt;
};

const readBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const messageOf = (body: unknown): string | undefined => {
  const record = z.record(z.string(), z.unknown()).safeParse(body);
  if (!record.success) return undefined;
  for (const key of ['errorMessage', 'errorCode', 'message']) {
    const value = record.data[key];
    if (typeof value === 'string' && value) return value;
  }
  return undefined;
};

export const requestJson = async (
  provider: string,
  request: HttpRequest,
): Promise<HttpResponse> => {
  for (let attempt = 0; ; attempt++) {
    const isLast = attempt === MAX_ATTEMPTS - 1;
    let response: Response;
    let body: unknown;
    try {
      response = await fetch(request.url, {
        method: request.method ?? 'GET',
        headers: {
          accept: 'application/json',
          ...(request.body === undefined
            ? {}
            : { 'content-type': 'application/json' }),
          ...request.headers,
        },
        body:
          request.body === undefined ? undefined : JSON.stringify(request.body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      body = await readBody(response);
    } catch (error) {
      if (isLast) {
        const reason = error instanceof Error ? error.name : 'network error';
        throw new ProviderError(provider, 'unavailable', reason);
      }
      await sleep(retryDelay(new Headers(), attempt));
      continue;
    }
    if (isRetryable(response.status) && !isLast) {
      await sleep(retryDelay(response.headers, attempt));
      continue;
    }
    return {
      status: response.status,
      headers: response.headers,
      body,
    };
  }
};

export const assertOk = (provider: string, response: HttpResponse): void => {
  if (response.status >= 200 && response.status < 300) return;
  const detail = messageOf(response.body);
  throw new ProviderError(
    provider,
    kindForStatus(response.status),
    detail ? `HTTP ${response.status} (${detail})` : `HTTP ${response.status}`,
  );
};

export const parseBody = <T>(
  provider: string,
  schema: z.ZodType<T>,
  body: unknown,
): T => {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ProviderError(
      provider,
      'invalid_response',
      z.prettifyError(result.error),
    );
  }
  return result.data;
};
