import { z } from 'zod';

import type {
  Candle,
  CandleRequest,
  InstrumentInfo,
} from '#/market-data/market-data.types';
import { assertOk, parseBody, requestJson } from '../http';
import type { MarketDataProvider } from '../market-data-provider';
import {
  baseUrlOf,
  nativeResolution,
  type ProviderDescriptor,
} from '../provider-descriptor';
import { RateLimiter } from '../rate-limiter';
import {
  accountSummarySchema,
  candlesResponseSchema,
  instrumentsResponseSchema,
  type OandaConfig,
} from './oanda.schemas';

const PROVIDER = 'oanda';
const PAGE_SIZE = 5000;
const REQUEST_INTERVAL_MS = 50;
const NATIVE_RESOLUTIONS = [
  'S5',
  'S10',
  'S15',
  'S30',
  'M1',
  'M2',
  'M4',
  'M5',
  'M10',
  'M15',
  'M30',
  'H1',
  'H2',
  'H3',
  'H4',
  'H6',
  'H8',
  'H12',
];

export const oandaDescriptor: ProviderDescriptor = {
  type: PROVIDER,
  label: 'OANDA',
  logo: 'https://www.oanda.com/favicon.ico',
  fields: [
    {
      key: 'baseUrl',
      label: 'API base URL',
      secret: false,
      required: false,
      default: 'https://api-fxtrade.oanda.com',
      suggestions: [
        'https://api-fxtrade.oanda.com',
        'https://api-fxpractice.oanda.com',
      ],
    },
    { key: 'accountId', label: 'Account id', secret: false, required: true },
    { key: 'token', label: 'API token', secret: true, required: true },
  ],
  resolutions: [
    ...NATIVE_RESOLUTIONS.map((code) => ({ code, native: code })),
    { code: 'D1', native: 'D' },
    { code: 'W1', native: 'W' },
  ],
};

export class OandaProvider implements MarketDataProvider {
  private readonly baseUrl: string;
  private readonly limiter = new RateLimiter(REQUEST_INTERVAL_MS);

  constructor(private readonly config: OandaConfig) {
    this.baseUrl = baseUrlOf(oandaDescriptor, config);
  }

  async testConnection(): Promise<void> {
    await this.get(
      `/v3/accounts/${encodeURIComponent(this.config.accountId)}/summary`,
      accountSummarySchema,
    );
  }

  async listInstruments(search?: string): Promise<InstrumentInfo[]> {
    const body = await this.get(
      `/v3/accounts/${encodeURIComponent(this.config.accountId)}/instruments`,
      instrumentsResponseSchema,
    );
    const term = search?.trim().toLowerCase();
    return body.instruments
      .filter(
        (instrument) =>
          !term ||
          instrument.name.toLowerCase().includes(term) ||
          instrument.displayName.toLowerCase().includes(term),
      )
      .map((instrument) => ({
        symbol: instrument.name,
        name: instrument.displayName,
        type: instrument.type,
        tradeable: true,
      }));
  }

  async *candles(request: CandleRequest): AsyncGenerator<Candle[]> {
    const from = request.from.getTime();
    const until = Math.min(request.to.getTime(), Date.now());
    const path = `/v3/accounts/${encodeURIComponent(
      this.config.accountId,
    )}/instruments/${encodeURIComponent(request.symbol)}/candles`;
    let cursor = from;
    let lastTime = -Infinity;
    while (cursor < until) {
      const query = new URLSearchParams({
        price: 'BA',
        granularity: nativeResolution(oandaDescriptor, request.resolution),
        count: String(PAGE_SIZE),
        from: new Date(cursor).toISOString(),
      });
      const body = await this.get(`${path}?${query}`, candlesResponseSchema);
      const page = body.candles
        .filter((candle) => candle.complete)
        .map((candle): Candle => ({
          time: candle.time,
          bid: {
            open: candle.bid.o,
            high: candle.bid.h,
            low: candle.bid.l,
            close: candle.bid.c,
          },
          ask: {
            open: candle.ask.o,
            high: candle.ask.h,
            low: candle.ask.l,
            close: candle.ask.c,
          },
          volume: candle.volume,
        }))
        .filter((candle) => {
          const time = candle.time.getTime();
          return time > lastTime && time >= from && time < until;
        });
      const newest = page[page.length - 1];
      if (!newest) return;
      lastTime = newest.time.getTime();
      yield page;
      const reachedEnd =
        body.candles.length < PAGE_SIZE ||
        body.candles.some((candle) => !candle.complete);
      if (reachedEnd) return;
      cursor = lastTime;
    }
  }

  async dispose(): Promise<void> {}

  private async get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    await this.limiter.acquire();
    const response = await requestJson(PROVIDER, {
      url: `${this.baseUrl}${path}`,
      headers: { authorization: `Bearer ${this.config.token}` },
    });
    assertOk(PROVIDER, response);
    return parseBody(PROVIDER, schema, response.body);
  }
}
