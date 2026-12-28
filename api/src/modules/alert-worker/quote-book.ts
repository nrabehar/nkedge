import type { LiveSpan } from './live-bars';

export type PriceSide = 'bid' | 'ask' | 'mid';

interface Quote {
  time: number;
  bid: number;
  ask: number;
}

type Spans = Record<PriceSide, LiveSpan>;

const MINUTE_MS = 60_000;
const KEPT_MINUTES = 120;

export interface LastPrice {
  at: number;
  price: number;
}

const priceOf = (quote: Quote, side: PriceSide): number =>
  side === 'mid' ? (quote.bid + quote.ask) / 2 : quote[side];

const extend = (
  span: LiveSpan | undefined,
  at: number,
  price: number,
): LiveSpan =>
  span
    ? {
        from: Math.min(span.from, at),
        to: Math.max(span.to, at),
        high: Math.max(span.high, price),
        low: Math.min(span.low, price),
        open: span.open,
        close: price,
      }
    : {
        from: at,
        to: at,
        open: price,
        high: price,
        low: price,
        close: price,
      };

const spansAfter = (spans: Spans | undefined, quote: Quote): Spans => {
  const next = (side: PriceSide): LiveSpan =>
    extend(spans?.[side], quote.time, priceOf(quote, side));
  return { bid: next('bid'), ask: next('ask'), mid: next('mid') };
};

export class QuoteBook {
  private readonly minutes = new Map<string, Map<number, Spans>>();
  private readonly fresh = new Map<string, Spans>();
  private readonly latest = new Map<string, Quote>();

  add(instrumentId: string, quote: Quote): void {
    this.fresh.set(
      instrumentId,
      spansAfter(this.fresh.get(instrumentId), quote),
    );
    this.keepMinute(instrumentId, quote);
    this.latest.set(instrumentId, quote);
  }

  drain(): ReadonlyMap<string, Spans> {
    const drained = new Map(this.fresh);
    this.fresh.clear();
    return drained;
  }

  last(instrumentId: string, side: PriceSide): LastPrice | undefined {
    const quote = this.latest.get(instrumentId);
    return quote && { at: quote.time, price: priceOf(quote, side) };
  }

  recent(instrumentId: string, side: PriceSide, from: number): LiveSpan[] {
    return [...(this.minutes.get(instrumentId)?.values() ?? [])]
      .map((spans) => spans[side])
      .filter((span) => span.from >= from);
  }

  closeBefore(
    instrumentId: string,
    side: PriceSide,
    end: number,
  ): number | undefined {
    return this.minutes.get(instrumentId)?.get(end - MINUTE_MS)?.[side].close;
  }

  forget(): void {
    this.fresh.clear();
    this.latest.clear();
    this.minutes.clear();
  }

  private keepMinute(instrumentId: string, quote: Quote): void {
    const minutes = this.minutes.get(instrumentId) ?? new Map<number, Spans>();
    const minute = Math.floor(quote.time / MINUTE_MS) * MINUTE_MS;
    minutes.set(minute, spansAfter(minutes.get(minute), quote));
    const oldest = minutes.keys().next().value;
    if (minutes.size > KEPT_MINUTES && oldest !== undefined) {
      minutes.delete(oldest);
    }
    this.minutes.set(instrumentId, minutes);
  }
}
