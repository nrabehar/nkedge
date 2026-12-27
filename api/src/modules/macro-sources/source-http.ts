import { XMLParser } from 'fast-xml-parser';
import type { z } from 'zod';

import {
  HostPacer,
  HttpUnreachable,
  parseJsonText,
  retryAfterMs,
  sendHttp,
  type HttpReply,
} from '@core/http';
import { ConnectorError, errorKindForStatus } from './connector-error';

const BROWSER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const REQUEST_TIMEOUT_MS = 45_000;

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
  parseTagValue: false,
  trimValues: true,
});

export interface SourceRequest {
  url: string;
  headers?: Record<string, string>;
}

export class SourceHttp {
  constructor(
    private readonly connector: string,
    private readonly pacer: HostPacer,
    private readonly intervalMs: number,
  ) {}

  async text(request: SourceRequest): Promise<string> {
    const reply = await this.send(request, false);
    return reply.text;
  }

  async bytes(request: SourceRequest): Promise<Uint8Array> {
    const reply = await this.send(request, true);
    return reply.bytes ?? new Uint8Array();
  }

  private async send(
    request: SourceRequest,
    binary: boolean,
  ): Promise<HttpReply> {
    const blocked = this.pacer.blockedFor(request.url);
    if (blocked > 0) {
      throw new ConnectorError(
        this.connector,
        'rate_limited',
        'host is cooling down',
        blocked,
      );
    }
    await this.pacer.wait(request.url, this.intervalMs);
    const reply = await sendHttp({
      url: request.url,
      headers: { 'user-agent': BROWSER_AGENT, ...request.headers },
      attempts: 2,
      timeoutMs: REQUEST_TIMEOUT_MS,
      retryRateLimited: false,
      binary,
    }).catch((error: unknown) => {
      if (error instanceof HttpUnreachable) {
        throw new ConnectorError(this.connector, 'unavailable', error.message);
      }
      throw error;
    });
    if (reply.status >= 200 && reply.status < 300) return reply;
    const wait = retryAfterMs(reply.headers);
    if (reply.status === 429) this.pacer.block(request.url, wait ?? 60_000);
    throw new ConnectorError(
      this.connector,
      errorKindForStatus(reply.status),
      `HTTP ${reply.status}`,
      wait,
    );
  }

  async json<T>(request: SourceRequest, schema: z.ZodType<T>): Promise<T> {
    const text = await this.text({
      ...request,
      headers: { accept: 'application/json', ...request.headers },
    });
    return this.check(schema, parseJsonText(text));
  }

  async xml<T>(request: SourceRequest, schema: z.ZodType<T>): Promise<T> {
    return this.check(schema, xml.parse(await this.text(request)));
  }

  check<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);
    if (!result.success) {
      throw new ConnectorError(
        this.connector,
        'invalid_response',
        result.error.issues
          .slice(0, 3)
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join('; '),
      );
    }
    return result.data;
  }
}
