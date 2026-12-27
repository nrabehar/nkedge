import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';

import { failureReason, retryAfterMs } from './http-client';
import { isPublicAddress } from './public-address';

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_REPLY_BYTES = 256_000;

export type RefusedReason =
  | 'invalid_address'
  | 'insecure_address'
  | 'private_address'
  | 'unknown_host';

export class AddressRefused extends Error {
  constructor(
    readonly reason: RefusedReason,
    readonly host: string,
  ) {
    super(`${host}: ${reason}`);
  }
}

export class GuardedRequestFailed extends Error {
  constructor(
    readonly host: string,
    readonly timedOut: boolean,
    reason: string,
  ) {
    super(`${host}: ${reason}`);
  }
}

export interface GuardedRequest {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string | Buffer;
  timeoutMs?: number;
  internalHosts?: readonly string[];
}

export interface GuardedReply {
  status: number;
  retryAfterMs?: number;
  text: string;
}

export interface SafeAddress {
  address: string;
  family: number;
}

const bareHost = (hostname: string): string =>
  hostname.replace(/^\[|\]$/g, '').toLowerCase();

const isInternal = (host: string, internalHosts: readonly string[]): boolean =>
  internalHosts.some((entry) => entry.toLowerCase() === host);

export const resolvePublic = async (
  hostname: string,
  internalHosts: readonly string[] = [],
): Promise<SafeAddress> => {
  const host = bareHost(hostname);
  const family = isIP(host);
  const found = family
    ? [{ address: host, family }]
    : await lookup(host, { all: true }).catch(() => []);
  const [first] = found;
  if (!first) throw new AddressRefused('unknown_host', host);
  if (isInternal(host, internalHosts)) return first;
  if (found.some((item) => !isPublicAddress(item.address))) {
    throw new AddressRefused('private_address', host);
  }
  return first;
};

const parseUrl = (text: string, internalHosts: readonly string[]): URL => {
  const url = URL.canParse(text) ? new URL(text) : undefined;
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new AddressRefused('invalid_address', '');
  }
  const host = bareHost(url.hostname);
  if (url.username || url.password) {
    throw new AddressRefused('invalid_address', host);
  }
  if (url.protocol === 'http:' && !isInternal(host, internalHosts)) {
    throw new AddressRefused('insecure_address', host);
  }
  return url;
};

export const checkAddress = async (
  text: string,
  internalHosts: readonly string[] = [],
): Promise<void> => {
  await resolvePublic(parseUrl(text, internalHosts).hostname, internalHosts);
};

export const sendGuarded = async (
  input: GuardedRequest,
): Promise<GuardedReply> => {
  const url = parseUrl(input.url, input.internalHosts ?? []);
  const target = await resolvePublic(url.hostname, input.internalHosts);
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  const signal = AbortSignal.timeout(input.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  return new Promise<GuardedReply>((resolve, reject) => {
    const fail = (error: unknown): void => {
      reject(
        new GuardedRequestFailed(
          url.hostname,
          signal.aborted,
          signal.aborted ? 'timeout' : failureReason(error),
        ),
      );
    };
    const outgoing = send(
      url,
      {
        method: input.method ?? 'POST',
        headers: {
          'user-agent': 'NkEdge',
          ...input.headers,
          'content-length': String(Buffer.byteLength(input.body ?? '')),
        },
        agent: false,
        signal,
        lookup: (_host, options, callback) => {
          if (options.all) {
            callback(null, [target]);
            return;
          }
          callback(null, target.address, target.family);
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on('data', (chunk: Buffer) => {
          size += chunk.byteLength;
          if (size <= MAX_REPLY_BYTES) chunks.push(chunk);
          else response.destroy();
        });
        response.on('error', fail);
        response.on('close', () => {
          const headers = new Headers();
          const retry = response.headers['retry-after'];
          if (retry) headers.set('retry-after', retry);
          resolve({
            status: response.statusCode ?? 0,
            retryAfterMs: retryAfterMs(headers),
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    outgoing.on('error', fail);
    outgoing.end(input.body);
  });
};
