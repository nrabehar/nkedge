import { z } from 'zod';

import type { AlertTrigger, ConditionOf } from './alert-conditions';
import { barTimeOf } from './bar-clock';

const GAP_MS = 5000;
const GAP_LIFE_MS = 7_200_000;

export interface PriceSpan {
  from: number;
  to: number;
  high: number;
  low: number;
  close: number;
}

export interface BarClose {
  barTime: number;
  end: number;
  close: number;
}

const stateSchema = z.object({
  seenTo: z.number(),
  sideSince: z.number(),
  last: z.number().nullable(),
  firedBar: z.number().nullable(),
  inside: z.boolean(),
  gap: z.object({ from: z.number(), to: z.number() }).nullable(),
});
export type PriceState = z.infer<typeof stateSchema>;

export interface PriceFire {
  at: number;
  price: number;
  direction: 'up' | 'down';
}

export interface PriceVerdict {
  fire?: PriceFire;
  state: PriceState;
}

type Watched = Pick<ConditionOf<'price'>, 'level' | 'direction'>;

export const startPriceState = (at: number): PriceState => ({
  seenTo: at,
  sideSince: at,
  last: null,
  firedBar: null,
  inside: false,
  gap: null,
});

export const readPriceState = (stored: unknown, start: number): PriceState => {
  const parsed = stateSchema.safeParse(stored);
  return parsed.success ? parsed.data : startPriceState(start);
};

export const unseenFrom = (state: PriceState): number =>
  state.gap ? Math.min(state.gap.from, state.seenTo) : state.seenTo;

const crossed = (
  { level, direction }: Watched,
  reference: number,
  high: number,
  low: number,
): 'up' | 'down' | undefined => {
  if (direction !== 'down' && reference < level && high >= level) return 'up';
  if (direction !== 'up' && reference > level && low <= level) return 'down';
  return undefined;
};

const beyond = (
  { level, direction }: Watched,
  high: number,
  low: number,
): 'up' | 'down' | undefined => {
  if (direction === 'above') return high > level ? 'up' : undefined;
  return low < level ? 'down' : undefined;
};

const isState = ({ direction }: Watched): boolean =>
  direction === 'above' || direction === 'below';

const sideOf = (price: number, level: number): number =>
  Math.sign(price - level);

const gapAfter = (
  state: PriceState,
  span: PriceSpan,
  fresh: boolean,
): PriceState['gap'] => {
  const { gap } = state;
  const reaches = gap !== null && (!fresh || span.from < gap.to);
  if (reaches && span.to >= gap.to) return null;
  if (reaches && !fresh) {
    return { from: Math.max(gap.from, span.to), to: gap.to };
  }
  if (!fresh) return null;
  const expired = gap !== null && span.to - gap.to > GAP_LIFE_MS;
  const open = expired ? null : gap;
  if (state.last === null || span.from - state.seenTo <= GAP_MS) return open;
  return { from: open?.from ?? state.seenTo, to: span.from };
};

const step = (
  condition: Watched,
  trigger: AlertTrigger,
  barMs: number,
  state: PriceState,
  span: PriceSpan,
): PriceVerdict => {
  const fresh = span.to > state.seenTo;
  const missed =
    state.gap !== null && span.to > state.gap.from && span.from < state.gap.to;
  if (!fresh && !missed) return { state };

  const whole = span.from >= state.sideSince;
  if (!fresh && !whole) {
    return { state: { ...state, gap: gapAfter(state, span, fresh) } };
  }
  const high = whole ? span.high : span.close;
  const low = whole ? span.low : span.close;
  const last = fresh ? span.close : (state.last ?? span.close);
  const seen = {
    ...state,
    last,
    seenTo: Math.max(state.seenTo, span.to),
    gap: gapAfter(state, span, fresh),
  };

  const standing = isState(condition);
  const direction = standing
    ? beyond(condition, high, low)
    : state.last === null
      ? undefined
      : crossed(condition, state.last, high, low);
  const bar = barTimeOf(span.to, barMs);
  const allowed =
    trigger === 'perBar' ? state.firedBar !== bar : !standing || !state.inside;
  const fires = direction !== undefined && allowed;
  const switched =
    state.last === null ||
    direction !== undefined ||
    sideOf(last, condition.level) !== sideOf(state.last, condition.level);
  return {
    ...(fires
      ? {
          fire: {
            at: span.to,
            price: direction === 'up' ? high : low,
            direction,
          },
        }
      : {}),
    state: {
      ...seen,
      sideSince: switched
        ? Math.max(state.sideSince, span.to)
        : state.sideSince,
      firedBar: fires ? bar : state.firedBar,
      inside: standing && beyond(condition, last, last) !== undefined,
    },
  };
};

export const watchPrice = (
  condition: Watched,
  trigger: AlertTrigger,
  barMs: number,
  spans: readonly PriceSpan[],
  start: PriceState,
): PriceVerdict => {
  let state = start;
  let fire: PriceFire | undefined;
  for (const span of spans.toSorted((a, b) => a.to - b.to)) {
    const verdict = step(condition, trigger, barMs, state, span);
    state = verdict.state;
    fire = verdict.fire ?? fire;
    if (fire && trigger === 'once') break;
  }
  return { fire, state };
};

export const watchCloses = (
  condition: Watched,
  closes: readonly BarClose[],
  start: PriceState,
): PriceVerdict => {
  let state = start;
  let fire: PriceFire | undefined;
  for (const bar of closes) {
    if (bar.end <= state.seenTo && state.last !== null) continue;
    const standing = isState(condition);
    const counts = bar.end > start.sideSince;
    const direction = !counts
      ? undefined
      : standing
        ? beyond(condition, bar.close, bar.close)
        : state.last === null
          ? undefined
          : crossed(condition, state.last, bar.close, bar.close);
    if (direction) fire = { at: bar.end, price: bar.close, direction };
    state = {
      ...state,
      last: bar.close,
      seenTo: Math.max(bar.end, state.seenTo),
      firedBar: direction ? bar.barTime : state.firedBar,
    };
  }
  return { fire, state };
};
