import { barTimeOf, type PriceSpan } from '#/alerts';
import type { StoredBar } from './stored-prices.service';

export interface LiveSpan extends PriceSpan {
  open: number;
}

export const withLiveSpans = (
  bars: readonly StoredBar[],
  spans: readonly LiveSpan[],
  collectedTo: number,
  step: number,
): StoredBar[] => {
  const next = [...bars];
  for (const span of spans) {
    if (span.from < collectedTo) continue;
    const time = barTimeOf(span.from, step);
    const last = next.at(-1);
    if (last && last.time > time) continue;
    if (last?.time === time) {
      next[next.length - 1] = {
        ...last,
        high: Math.max(last.high, span.high),
        low: Math.min(last.low, span.low),
        close: span.close,
      };
      continue;
    }
    next.push({
      time,
      open: span.open,
      high: span.high,
      low: span.low,
      close: span.close,
      volume: 0,
    });
  }
  return next;
};
