import { setTimeout as sleep } from 'node:timers/promises';

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 500;
const MAX_RETRY_AFTER_MS = 10_000;

export interface HttpRequest {
  url: string;
  method?: 'GET' | 'POST' | 'DELETE';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  attempts?: number;
  retryRateLimited?: boolean;
  signal?: AbortSignal;
  binary?: boolean;
}

export interface HttpReply {
  status: number;
  headers: Headers;
  text: string;
  bytes?: Uint8Array;
}

export class HttpUnreachable extends Error {
  constructor(
    readonly url: string,
    reason: string,
  ) {
    super(`${new URL(url).host}: ${reason}`);
  }
}

const isRetryable = (status: number, retryRateLimited: boolean): boolean =>
  (status === 429 && retryRateLimited) || status >= 500;

export const retryAfterMs = (headers: Headers): number | undefined => {
  const value = headers.get('retry-after');
  if (value === null) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
};

const backoffMs = (headers: Headers, attempt: number): number =>
  Math.min(
    retryAfterMs(headers) ?? BASE_BACKOFF_MS * 2 ** attempt,
    MAX_RETRY_AFTER_MS,
  );

const codeOf = (value: unknown): string | undefined => {
  if (typeof value !== 'object' || value === null || !('code' in value))
    return undefined;
  return typeof value.code === 'string' ? value.code : undefined;
};

export const failureReason = (error: unknown): string => {
  if (!(error instanceof Error)) return 'network error';
  const code = codeOf(error.cause) ?? codeOf(error);
  return code ? `${error.name} ${code}` : error.name;
};

const signalFor = (request: HttpRequest): AbortSignal => {
  const timeout = AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  return request.signal ? AbortSignal.any([timeout, request.signal]) : timeout;
};

export const sendHttp = async (request: HttpRequest): Promise<HttpReply> => {
  const attempts = request.attempts ?? DEFAULT_ATTEMPTS;
  for (let attempt = 0; ; attempt++) {
    const isLast = attempt >= attempts - 1;
    try {
      const response = await fetch(request.url, {
        method: request.method ?? 'GET',
        headers: request.headers,
        body: request.body,
        signal: signalFor(request),
      });
      const bytes = request.binary
        ? new Uint8Array(await response.arrayBuffer())
        : undefined;
      const text = bytes ? '' : await response.text();
      if (
        isRetryable(response.status, request.retryRateLimited ?? true) &&
        !isLast
      ) {
        await sleep(backoffMs(response.headers, attempt));
        continue;
      }
      return {
        status: response.status,
        headers: response.headers,
        text,
        ...(bytes ? { bytes } : {}),
      };
    } catch (error) {
      if (isLast || request.signal?.aborted) {
        throw new HttpUnreachable(request.url, failureReason(error));
      }
      await sleep(backoffMs(new Headers(), attempt));
    }
  }
};

export const parseJsonText = (text: string): unknown => {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
