import { z } from 'zod';

import {
  stepMs as resolutionStepMs,
  type Candle,
  type CandleRequest,
  type InstrumentDetails,
  type InstrumentInfo,
  type MarketStatus,
  type Quote,
} from '#/market-data/market-data.types';
import { assertOk, parseBody, requestJson } from '../http';
import type { MarketDataProvider } from '../market-data-provider';
import {
  baseUrlOf,
  nativeResolution,
  type ProviderDescriptor,
} from '../provider-descriptor';
import { ProviderError } from '../provider-error';
import { RateLimiter } from '../rate-limiter';
import { parseJson, socketMessages, streamingUrl } from '../streaming';
import {
  marketDetailsSchema,
  marketsResponseSchema,
  pricesResponseSchema,
  quoteMessageSchema,
  sessionBodySchema,
  type CapitalConfig,
} from './capital.schemas';

const PROVIDER = 'capital';
const STREAM_PING_MS = 300_000;
const SESSION_TTL_MS = 9 * 60_000;
const PAGE_SIZE = 1000;
const REQUEST_INTERVAL_MS = 120;
const SESSION_INTERVAL_MS = 1100;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const capitalDescriptor: ProviderDescriptor = {
  type: PROVIDER,
  label: 'Capital.com',
  logo: 'https://capital.com/favicon.ico',
  categories: {
    CURRENCIES: 'forex',
    CRYPTOCURRENCIES: 'crypto',
    SHARES: 'stocks',
    INDICES: 'indices',
    COMMODITIES: 'commodities',
    BONDS: 'bonds',
    RATES: 'bonds',
    ETF: 'funds',
  },
  fields: [
    {
      key: 'baseUrl',
      label: 'API base URL',
      secret: false,
      required: false,
      default: 'https://api-capital.backend-capital.com',
      suggestions: [
        'https://api-capital.backend-capital.com',
        'https://demo-api-capital.backend-capital.com',
      ],
    },
    { key: 'apiKey', label: 'API key', secret: true, required: true },
    { key: 'identifier', label: 'Identifier', secret: true, required: true },
    { key: 'password', label: 'Password', secret: true, required: true },
  ],
  resolutions: [
    { code: 'M1', native: 'MINUTE' },
    { code: 'M5', native: 'MINUTE_5' },
    { code: 'M15', native: 'MINUTE_15' },
    { code: 'M30', native: 'MINUTE_30' },
    { code: 'H1', native: 'HOUR' },
    { code: 'H4', native: 'HOUR_4' },
    { code: 'D1', native: 'DAY' },
    { code: 'W1', native: 'WEEK' },
  ],
  quotes: true,
};

interface Session {
  cst: string;
  securityToken: string;
  streamingHost: string | undefined;
  lastUsed: number;
}

const isNoPrices = (error: unknown): boolean =>
  error instanceof ProviderError &&
  error.kind === 'not_found' &&
  error.message.includes('prices.not-found');

const formatTime = (ms: number): string =>
  new Date(ms).toISOString().slice(0, 19);

const marketStatusOf = (status: string | undefined): MarketStatus => {
  if (status === undefined) return 'unknown';
  return status === 'TRADEABLE' ? 'open' : 'closed';
};

export class CapitalProvider implements MarketDataProvider {
  private readonly baseUrl: string;
  private readonly limiter = new RateLimiter(REQUEST_INTERVAL_MS);
  private readonly sessionLimiter = new RateLimiter(SESSION_INTERVAL_MS);
  private session?: Session;
  private pendingLogin?: Promise<Session>;

  constructor(private readonly config: CapitalConfig) {
    this.baseUrl = baseUrlOf(capitalDescriptor, config);
  }

  async testConnection(): Promise<void> {
    this.session = undefined;
    await this.ensureSession();
  }

  async listInstruments(search?: string): Promise<InstrumentInfo[]> {
    const query = search ? `?searchTerm=${encodeURIComponent(search)}` : '';
    const body = await this.get(
      `/api/v1/markets${query}`,
      marketsResponseSchema,
    );
    return body.markets.map((market) => ({
      symbol: market.epic,
      name: market.instrumentName,
      type: market.instrumentType,
      status: marketStatusOf(market.marketStatus),
    }));
  }

  async details(symbol: string): Promise<InstrumentDetails> {
    const body = await this.get(
      `/api/v1/markets/${encodeURIComponent(symbol)}`,
      marketDetailsSchema,
    );
    const currencies = body.instrument?.currencies ?? [];
    const hours = body.instrument?.openingHours;
    return {
      currency: (currencies.find((item) => item.isDefault) ?? currencies[0])
        ?.code,
      status: marketStatusOf(body.snapshot?.marketStatus),
      timezone: hours?.zone ?? undefined,
      sessions: DAYS.flatMap((day) => {
        const ranges = hours?.[day];
        return ranges && ranges.length > 0 ? [{ day, ranges }] : [];
      }),
    };
  }

  async *candles(request: CandleRequest): AsyncGenerator<Candle[]> {
    const stepMs = resolutionStepMs(request.resolution);
    const windowMs = stepMs * (PAGE_SIZE - 1);
    const until = Math.min(request.to.getTime(), Date.now());
    const from = request.from.getTime();
    const resolution = nativeResolution(capitalDescriptor, request.resolution);
    let cursor = from;
    let lastTime = -Infinity;
    while (cursor < until) {
      const end = Math.min(cursor + windowMs, until);
      const query = new URLSearchParams({
        resolution,
        max: String(PAGE_SIZE),
        from: formatTime(cursor),
        to: formatTime(end),
      });
      const body = await this.get(
        `/api/v1/prices/${encodeURIComponent(request.symbol)}?${query}`,
        pricesResponseSchema,
      ).catch((error: unknown) => {
        if (isNoPrices(error)) return { prices: [] };
        throw error;
      });
      const page = body.prices
        .map((price): Candle => ({
          time: price.snapshotTimeUTC,
          bid: {
            open: String(price.openPrice.bid),
            high: String(price.highPrice.bid),
            low: String(price.lowPrice.bid),
            close: String(price.closePrice.bid),
          },
          ask: {
            open: String(price.openPrice.ask ?? price.openPrice.bid),
            high: String(price.highPrice.ask ?? price.highPrice.bid),
            low: String(price.lowPrice.ask ?? price.lowPrice.bid),
            close: String(price.closePrice.ask ?? price.closePrice.bid),
          },
          volume: price.lastTradedVolume ?? 0,
        }))
        .filter((candle) => {
          const time = candle.time.getTime();
          return (
            time > lastTime &&
            time >= from &&
            time < until &&
            time + stepMs <= Date.now()
          );
        })
        .toSorted((a, b) => a.time.getTime() - b.time.getTime());
      const newest = page[page.length - 1];
      if (newest) {
        lastTime = newest.time.getTime();
        yield page;
      }
      cursor = end;
    }
  }

  async *quotes(
    symbols: readonly string[],
    signal: AbortSignal,
  ): AsyncGenerator<Quote> {
    const session = await this.ensureSession();
    const host =
      session.streamingHost?.replace(/\/+$/, '') ??
      streamingUrl(this.baseUrl, /(^|-)api-/, '$1api-streaming-', 'wss:');
    const credentials = {
      cst: session.cst,
      securityToken: session.securityToken,
    };
    const messages = socketMessages(`${host}/connect`, {
      signal,
      onOpen: (send) =>
        send(
          JSON.stringify({
            destination: 'marketData.subscribe',
            correlationId: '1',
            ...credentials,
            payload: { epics: symbols },
          }),
        ),
      keepAlive: {
        everyMs: STREAM_PING_MS,
        message: () =>
          JSON.stringify({
            destination: 'ping',
            correlationId: '2',
            ...credentials,
          }),
      },
    });
    for await (const text of messages) {
      const parsed = quoteMessageSchema.safeParse(parseJson(text));
      if (!parsed.success) continue;
      const { payload } = parsed.data;
      yield {
        symbol: payload.epic,
        time: new Date(payload.timestamp),
        bid: payload.bid,
        ask: payload.ofr,
      };
    }
  }

  async dispose(): Promise<void> {
    const session = this.session;
    this.session = undefined;
    if (!session) return;
    try {
      await requestJson(PROVIDER, {
        url: `${this.baseUrl}/api/v1/session`,
        method: 'DELETE',
        headers: this.authHeaders(session),
      });
    } catch {
      return;
    }
  }

  private authHeaders(session: Session): Record<string, string> {
    return {
      'X-CAP-API-KEY': this.config.apiKey,
      CST: session.cst,
      'X-SECURITY-TOKEN': session.securityToken,
    };
  }

  private async ensureSession(): Promise<Session> {
    const current = this.session;
    if (current && Date.now() - current.lastUsed < SESSION_TTL_MS) {
      return current;
    }
    this.pendingLogin ??= this.openSession().finally(() => {
      this.pendingLogin = undefined;
    });
    return this.pendingLogin;
  }

  private async openSession(): Promise<Session> {
    await this.sessionLimiter.acquire();
    const response = await requestJson(PROVIDER, {
      url: `${this.baseUrl}/api/v1/session`,
      method: 'POST',
      headers: { 'X-CAP-API-KEY': this.config.apiKey },
      body: {
        identifier: this.config.identifier,
        password: this.config.password,
        encryptedPassword: false,
      },
    });
    assertOk(PROVIDER, response);
    const cst = response.headers.get('cst');
    const securityToken = response.headers.get('x-security-token');
    if (!cst || !securityToken) {
      throw new ProviderError(
        PROVIDER,
        'invalid_response',
        'session tokens missing',
      );
    }
    const streaming = sessionBodySchema.safeParse(response.body);
    this.session = {
      cst,
      securityToken,
      streamingHost: streaming.success
        ? streaming.data.streamingHost
        : undefined,
      lastUsed: Date.now(),
    };
    return this.session;
  }

  private async get<T>(
    path: string,
    schema: z.ZodType<T>,
    retried = false,
  ): Promise<T> {
    const session = await this.ensureSession();
    await this.limiter.acquire();
    const response = await requestJson(PROVIDER, {
      url: `${this.baseUrl}${path}`,
      headers: this.authHeaders(session),
    });
    if (response.status === 401 && !retried) {
      this.session = undefined;
      return this.get(path, schema, true);
    }
    assertOk(PROVIDER, response);
    session.lastUsed = Date.now();
    return parseBody(PROVIDER, schema, response.body);
  }
}
