import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
  SeriesPreset,
} from '../connector-types';
import { parseNumber } from '../parse-values';
import type { SourceHttp } from '../source-http';

const funding = (
  venue: string,
  symbol: string,
  subject: string,
  label: string,
): SeriesPreset => ({
  ref: `${venue}:${symbol}`,
  name: `${label} perpetual funding rate`,
  subject,
  kind: 'funding',
  unit: '%',
});

export const fundingDescriptor: ConnectorDescriptor = {
  type: 'crypto-funding',
  label: 'Crypto perpetual funding rates',
  kind: 'series',
  site: 'https://www.binance.com/en/futures/funding-history',
  fields: [],
  pollSeconds: 1800,
  minIntervalMs: 500,
  publicationLagHours: 0,
  presets: [
    funding('binance', 'BTCUSDT', 'BTC', 'Binance BTC'),
    funding('binance', 'ETHUSDT', 'ETH', 'Binance ETH'),
    funding('bybit', 'BTCUSDT', 'BTC', 'Bybit BTC'),
    funding('bybit', 'ETHUSDT', 'ETH', 'Bybit ETH'),
    funding('okx', 'BTC-USDT-SWAP', 'BTC', 'OKX BTC'),
    funding('okx', 'ETH-USDT-SWAP', 'ETH', 'OKX ETH'),
  ],
};

export const fundingConfigSchema = z.object({});

const DAY_MS = 86_400_000;
const HISTORY_MS = 3 * 365 * DAY_MS;
const SYMBOL = /^[A-Z0-9-]{3,30}$/;
const MAX_PAGES = 20;

const binanceRows = z.array(
  z.object({ fundingTime: z.number(), fundingRate: z.string() }),
);
const bybitReply = z.object({
  result: z.object({
    list: z.array(
      z.object({ fundingRateTimestamp: z.string(), fundingRate: z.string() }),
    ),
  }),
});
const okxReply = z.object({
  data: z.array(z.object({ fundingTime: z.string(), fundingRate: z.string() })),
});

interface Print {
  time: number;
  rate: string;
}

const toObservation = (print: Print): Observation[] => {
  const rate = parseNumber(print.rate);
  if (rate === null || !Number.isFinite(print.time)) return [];
  return [{ period: new Date(print.time), value: rate * 100 }];
};

export class FundingSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const [venue, symbol] = ref.split(':');
    if (!symbol || !SYMBOL.test(symbol)) return [];
    const from = since?.getTime() ?? Date.now() - HISTORY_MS;
    const prints = await this.prints(venue, symbol, from);
    const unique = new Map(
      prints
        .filter((print) => print.time >= from)
        .map((print) => [print.time, print]),
    );
    return [...unique.values()]
      .toSorted((a, b) => a.time - b.time)
      .flatMap(toObservation);
  }

  private prints(
    venue: string | undefined,
    symbol: string,
    from: number,
  ): Promise<Print[]> {
    if (venue === 'binance') return this.binance(symbol, from);
    if (venue === 'bybit') return this.bybit(symbol, from);
    if (venue === 'okx') return this.okx(symbol, from);
    return Promise.resolve([]);
  }

  private async binance(symbol: string, from: number): Promise<Print[]> {
    const prints: Print[] = [];
    let start = from;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const rows = await this.http.json(
        {
          url: `https://fapi.binance.com/fapi/v1/fundingRate?symbol=${symbol}&startTime=${start}&limit=1000`,
        },
        binanceRows,
      );
      prints.push(
        ...rows.map((row) => ({
          time: row.fundingTime,
          rate: row.fundingRate,
        })),
      );
      const last = rows.at(-1);
      if (!last || rows.length < 1000) break;
      start = last.fundingTime + 1;
    }
    return prints;
  }

  private async bybit(symbol: string, from: number): Promise<Print[]> {
    const prints: Print[] = [];
    let end = Date.now();
    for (let page = 0; page < MAX_PAGES && end > from; page += 1) {
      const reply = await this.http.json(
        {
          url: `https://api.bybit.com/v5/market/funding/history?category=linear&symbol=${symbol}&startTime=${from}&endTime=${end}&limit=200`,
        },
        bybitReply,
      );
      const rows = reply.result.list.map((row) => ({
        time: Number(row.fundingRateTimestamp),
        rate: row.fundingRate,
      }));
      prints.push(...rows);
      if (rows.length < 200) break;
      end = Math.min(...rows.map((row) => row.time)) - 1;
    }
    return prints;
  }

  private async okx(symbol: string, from: number): Promise<Print[]> {
    const prints: Print[] = [];
    let before = '';
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const reply = await this.http.json(
        {
          url: `https://www.okx.com/api/v5/public/funding-rate-history?instId=${symbol}&limit=100${before}`,
        },
        okxReply,
      );
      const rows = reply.data.map((row) => ({
        time: Number(row.fundingTime),
        rate: row.fundingRate,
      }));
      prints.push(...rows);
      const oldest = Math.min(...rows.map((row) => row.time));
      if (rows.length < 100 || oldest <= from) break;
      before = `&after=${oldest}`;
    }
    return prints;
  }
}
