import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { parseNumber } from '../parse-values';
import type { SourceHttp } from '../source-http';

const MS_PER_MINUTE = 60_000;
const LARGE_MOVE_BPS = 50;

export const kalshiDescriptor: ConnectorDescriptor = {
  type: 'kalshi',
  label: 'Kalshi policy decision markets',
  kind: 'series',
  site: 'https://docs.kalshi.com',
  fields: [],
  pollSeconds: 120,
  minIntervalMs: 1000,
  publicationLagHours: 0,
  presets: [
    {
      ref: 'KXFEDDECISION#1',
      name: 'Expected Fed move at the next meeting',
      subject: 'USD',
      kind: 'policy_expectation',
      unit: 'bps',
    },
    {
      ref: 'KXFEDDECISION#2',
      name: 'Expected Fed move at the meeting after next',
      subject: 'USD',
      kind: 'policy_expectation',
      unit: 'bps',
    },
  ],
};

export const kalshiConfigSchema = z.object({});

const marketSchema = z.object({
  event_ticker: z.string(),
  close_time: z.string(),
  yes_sub_title: z.string(),
  yes_bid_dollars: z.string().nullable().optional(),
  yes_ask_dollars: z.string().nullable().optional(),
  last_price_dollars: z.string().nullable().optional(),
});
const replySchema = z.object({ markets: z.array(marketSchema) });
type Market = z.infer<typeof marketSchema>;

const REF = /^([A-Z0-9]+)#([1-9])$/;
const BPS = /(\d+)\s*bps/i;

const directionOf = (label: string): number => {
  if (/hike|raise/i.test(label)) return 1;
  if (/cut|lower/i.test(label)) return -1;
  return 0;
};

export const moveOf = (label: string): number => {
  const direction = directionOf(label);
  if (direction === 0) return 0;
  if (/>\s*\d+/.test(label)) return direction * LARGE_MOVE_BPS;
  const bps = BPS.exec(label);
  return direction * (bps ? Number(bps[1]) : LARGE_MOVE_BPS / 2);
};

const priceOf = (market: Market): number | null => {
  const bid = parseNumber(market.yes_bid_dollars);
  const ask = parseNumber(market.yes_ask_dollars);
  if (bid !== null && ask !== null && ask >= bid) return (bid + ask) / 2;
  return parseNumber(market.last_price_dollars);
};

export const expectedMove = (markets: readonly Market[]): number | null => {
  const priced = markets.flatMap((market) => {
    const price = priceOf(market);
    return price === null
      ? []
      : [{ price, move: moveOf(market.yes_sub_title) }];
  });
  const total = priced.reduce((sum, item) => sum + item.price, 0);
  if (total <= 0) return null;
  return priced.reduce((sum, item) => sum + item.price * item.move, 0) / total;
};

const minute = (date: Date): Date =>
  new Date(Math.floor(date.getTime() / MS_PER_MINUTE) * MS_PER_MINUTE);

export class KalshiSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(ref: string): Promise<Observation[]> {
    const match = REF.exec(ref);
    if (!match) return [];
    const url = new URL(
      'https://api.elections.kalshi.com/trade-api/v2/markets',
    );
    url.searchParams.set('series_ticker', match[1] ?? '');
    url.searchParams.set('status', 'open');
    url.searchParams.set('limit', '200');
    const reply = await this.http.json({ url: url.toString() }, replySchema);
    const events = [
      ...new Set(
        reply.markets
          .toSorted((a, b) => a.close_time.localeCompare(b.close_time))
          .map((market) => market.event_ticker),
      ),
    ];
    const event = events[Number(match[2]) - 1];
    if (!event) return [];
    const value = expectedMove(
      reply.markets.filter((market) => market.event_ticker === event),
    );
    if (value === null) return [];
    const now = new Date();
    return [{ period: minute(now), value, availableAt: now }];
  }
}
