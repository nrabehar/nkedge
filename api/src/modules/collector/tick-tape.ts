import type { Candle } from '#/market-data/market-data.types';

const SECOND_MS = 1000;

interface PricedQuote {
  time: number;
  bid: number;
  ask: number;
}

export interface SecondBar {
  time: number;
  bid: { open: number; high: number; low: number; close: number };
  ask: { open: number; high: number; low: number; close: number };
  ticks: number;
}

export interface TickTape {
  lastTime: number;
  second: SecondBar | undefined;
}

export interface TapeStep {
  tape: TickTape;
  tick: PricedQuote;
  closed: SecondBar | undefined;
}

export const EMPTY_TAPE: TickTape = { lastTime: -Infinity, second: undefined };

const flat = (price: number) => ({
  open: price,
  high: price,
  low: price,
  close: price,
});

const extend = (ohlc: SecondBar['bid'], price: number): SecondBar['bid'] => ({
  open: ohlc.open,
  high: Math.max(ohlc.high, price),
  low: Math.min(ohlc.low, price),
  close: price,
});

export const recordQuote = (tape: TickTape, quote: PricedQuote): TapeStep => {
  const time = Math.max(Math.round(quote.time), tape.lastTime + 1);
  const tick = { time, bid: quote.bid, ask: quote.ask };
  const bucket = Math.floor(time / SECOND_MS) * SECOND_MS;
  const current = tape.second;
  if (current && current.time === bucket) {
    return {
      tape: {
        lastTime: time,
        second: {
          time: bucket,
          bid: extend(current.bid, quote.bid),
          ask: extend(current.ask, quote.ask),
          ticks: current.ticks + 1,
        },
      },
      tick,
      closed: undefined,
    };
  }
  return {
    tape: {
      lastTime: time,
      second: {
        time: bucket,
        bid: flat(quote.bid),
        ask: flat(quote.ask),
        ticks: 1,
      },
    },
    tick,
    closed: current,
  };
};

const text = (ohlc: SecondBar['bid']) => ({
  open: String(ohlc.open),
  high: String(ohlc.high),
  low: String(ohlc.low),
  close: String(ohlc.close),
});

export const tickCandle = (tick: PricedQuote): Candle => ({
  time: new Date(tick.time),
  bid: text(flat(tick.bid)),
  ask: text(flat(tick.ask)),
  volume: 1,
});

export const secondCandle = (bar: SecondBar): Candle => ({
  time: new Date(bar.time),
  bid: text(bar.bid),
  ask: text(bar.ask),
  volume: bar.ticks,
});
