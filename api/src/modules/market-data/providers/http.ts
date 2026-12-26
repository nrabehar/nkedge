import { z } from 'zod';

import { HttpUnreachable, parseJsonText, sendHttp } from '@core/http';
import { kindForStatus, ProviderError } from './provider-error';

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
  try {
    const reply = await sendHttp({
      url: request.url,
      method: request.method,
      headers: {
        accept: 'application/json',
        ...(request.body === undefined
          ? {}
          : { 'content-type': 'application/json' }),
        ...request.headers,
      },
      body:
        request.body === undefined ? undefined : JSON.stringify(request.body),
    });
    return {
      status: reply.status,
      headers: reply.headers,
      body: parseJsonText(reply.text),
    };
  } catch (error) {
    if (error instanceof HttpUnreachable) {
      throw new ProviderError(provider, 'unavailable', error.message);
    }
    throw error;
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
