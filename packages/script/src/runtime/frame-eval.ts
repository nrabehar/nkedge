import type { FrameView } from './frames';
import { MISSING, type Candle, type Value } from './value';

interface InnerScript {
  step(bar: number): void;
  restep(bar: number): void;
  value(): Value;
}

export type InnerFactory = (candles: Candle[]) => InnerScript;

export type FrameReader = (bar: number) => Value;

const emptyValue = (arity: number): Value =>
  arity > 0 ? Array.from({ length: arity }, () => MISSING) : MISSING;

export const confirmedReader = (
  view: FrameView,
  create: InnerFactory,
  arity: number,
): FrameReader => {
  const inner = create(view.candles.slice());
  const values: Value[] = [];
  let stepped = -1;
  return (bar) => {
    const index = view.closed(bar);
    if (index < 0) return emptyValue(arity);
    while (stepped < index) {
      stepped += 1;
      inner.step(stepped);
      values[stepped] = inner.value();
    }
    return values[index];
  };
};

export const liveReader = (
  view: FrameView,
  create: InnerFactory,
  arity: number,
): FrameReader => {
  const candles: Candle[] = [];
  const inner = create(candles);
  const memo: Value[] = [];
  let final = -1;
  let provisional = -1;
  const settle = (until: number): void => {
    while (final < until) {
      const next = final + 1;
      const closed = view.candles[next];
      if (!closed) break;
      candles[next] = closed;
      if (next === provisional) {
        inner.restep(next);
        provisional = -1;
      } else {
        inner.step(next);
      }
      final = next;
    }
  };
  return (bar) => {
    const known = memo[bar];
    if (known !== undefined) return known;
    const index = view.closed(bar) + 1;
    const developing = view.developing(bar);
    if (!developing) return emptyValue(arity);
    settle(index - 1);
    candles.length = index;
    candles[index] = developing;
    if (provisional === index) inner.restep(index);
    else inner.step(index);
    provisional = index;
    memo[bar] = inner.value();
    return memo[bar];
  };
};
