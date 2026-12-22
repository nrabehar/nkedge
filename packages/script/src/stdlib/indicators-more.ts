import type { Impl } from '../runtime/context';
import { isMissing, MISSING, toNumber, type Value } from '../runtime/value';
import { BOOL, INT, NUMBER, tupleOf } from '../semantic/types';
import { num, trueRange } from './indicators';
import {
  makeEma,
  makeHighest,
  makeLag,
  makeLowest,
  makeRma,
  makeSma,
  makeStdev,
  type Step,
} from './kernels';
import { optional, required, type FunctionSpec, type ParamSpec } from './spec';

export const define = (
  name: string,
  summary: string,
  params: readonly ParamSpec[],
  returns: FunctionSpec['returns'],
  create: () => Impl,
): FunctionSpec => ({
  name,
  category: 'indicators',
  summary,
  params,
  returns,
  result: 'bar',
  stateful: true,
  create,
});

export const SOURCE = required('source', NUMBER);
export const LENGTH = required('length', INT, 'param');

export const windowOf = (length: number) => {
  const values: number[] = [];
  return {
    push(value: number): number[] {
      values.push(value);
      if (values.length > length) values.shift();
      return values;
    },
    full: () => values.length >= length,
  };
};

export const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

export const average = (values: readonly number[]): number =>
  sum(values) / values.length;

export const windowed = (
  name: string,
  summary: string,
  extra: readonly ParamSpec[],
  measure: (values: number[], args: readonly Value[]) => number,
): FunctionSpec =>
  define(name, summary, [SOURCE, LENGTH, ...extra], NUMBER, () => {
    let window: ReturnType<typeof windowOf> | undefined;
    return (args) => {
      window ??= windowOf(num(args, 1));
      const values = window.push(num(args, 0));
      if (!window.full() || values.some((item) => Number.isNaN(item))) {
        return MISSING;
      }
      return measure(values, args);
    };
  });

const almaKernel = (): Impl => {
  let window: ReturnType<typeof windowOf> | undefined;
  let weights: number[] = [];
  return (args) => {
    const length = num(args, 1);
    if (!window) {
      window = windowOf(length);
      const offset = isMissing(args[2]) ? 0.85 : num(args, 2);
      const sigma = isMissing(args[3]) ? 6 : num(args, 3);
      const center = Math.floor(offset * (length - 1));
      const spread = length / sigma;
      weights = Array.from({ length }, (_, index) =>
        Math.exp(-((index - center) ** 2) / (2 * spread * spread)),
      );
    }
    const values = window.push(num(args, 0));
    if (!window.full() || values.some((item) => Number.isNaN(item))) {
      return MISSING;
    }
    return (
      values.reduce(
        (total, value, index) => total + value * (weights[index] ?? 0),
        0,
      ) / sum(weights)
    );
  };
};

const percentile = (values: number[], fraction: number): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const position = Math.min(Math.max(fraction, 0), 1) * (sorted.length - 1);
  const low = Math.floor(position);
  const high = Math.ceil(position);
  const lower = sorted[low] ?? MISSING;
  const upper = sorted[high] ?? MISSING;
  return lower + (upper - lower) * (position - low);
};

const correlationKernel = (): Impl => {
  let first: ReturnType<typeof windowOf> | undefined;
  let second: ReturnType<typeof windowOf> | undefined;
  return (args) => {
    const length = num(args, 2);
    first ??= windowOf(length);
    second ??= windowOf(length);
    const a = first.push(num(args, 0));
    const b = second.push(num(args, 1));
    if (!first.full() || [...a, ...b].some((item) => Number.isNaN(item))) {
      return MISSING;
    }
    const meanA = average(a);
    const meanB = average(b);
    let cross = 0;
    let spreadA = 0;
    let spreadB = 0;
    a.forEach((item, index) => {
      const x = item - meanA;
      const y = (b[index] ?? MISSING) - meanB;
      cross += x * y;
      spreadA += x * x;
      spreadB += y * y;
    });
    const scale = Math.sqrt(spreadA * spreadB);
    return scale === 0 ? MISSING : cross / scale;
  };
};

const cmoKernel = (): Impl => {
  let ups: ReturnType<typeof windowOf> | undefined;
  let downs: ReturnType<typeof windowOf> | undefined;
  let previous = MISSING;
  return (args) => {
    const length = num(args, 1);
    ups ??= windowOf(length);
    downs ??= windowOf(length);
    const value = num(args, 0);
    const change = value - previous;
    previous = value;
    const up = ups.push(change > 0 ? change : 0);
    const down = downs.push(change < 0 ? -change : 0);
    if (!ups.full() || Number.isNaN(change)) return MISSING;
    const gain = sum(up);
    const loss = sum(down);
    return gain + loss === 0 ? 0 : (100 * (gain - loss)) / (gain + loss);
  };
};

const tsiKernel = (): Impl => {
  let lag: ((value: number) => number) | undefined;
  let fastMove: Step | undefined;
  let slowMove: Step | undefined;
  let fastAbs: Step | undefined;
  let slowAbs: Step | undefined;
  return (args) => {
    const short = num(args, 1);
    const long = num(args, 2);
    lag ??= makeLag(1);
    fastMove ??= makeEma(short);
    slowMove ??= makeEma(long);
    fastAbs ??= makeEma(short);
    slowAbs ??= makeEma(long);
    const move = num(args, 0) - lag(num(args, 0));
    const smoothed = slowMove(fastMove(move));
    const scale = slowAbs(fastAbs(Math.abs(move)));
    return scale === 0 ? 0 : (100 * smoothed) / scale;
  };
};

const williamsKernel = (): Impl => {
  let high: Step | undefined;
  let low: Step | undefined;
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return MISSING;
    high ??= makeHighest(num(args, 0));
    low ??= makeLowest(num(args, 0));
    const top = high(candle.high);
    const bottom = low(candle.low);
    return top === bottom
      ? MISSING
      : (100 * (candle.close - top)) / (top - bottom);
  };
};

const gravityKernel = (): Impl => {
  let window: ReturnType<typeof windowOf> | undefined;
  return (args) => {
    window ??= windowOf(num(args, 1));
    const values = window.push(num(args, 0));
    if (!window.full() || values.some((item) => Number.isNaN(item))) {
      return MISSING;
    }
    const total = sum(values);
    if (total === 0) return MISSING;
    const newestFirst = values.toReversed();
    return (
      -newestFirst.reduce((acc, value, index) => acc + value * (index + 1), 0) /
      total
    );
  };
};

const directionalKernel = (): Impl => {
  let plus: Step | undefined;
  let minus: Step | undefined;
  let range: Step | undefined;
  let adx: Step | undefined;
  let previousHigh = MISSING;
  let previousLow = MISSING;
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return [MISSING, MISSING, MISSING];
    const length = num(args, 0);
    plus ??= makeRma(length);
    minus ??= makeRma(length);
    range ??= makeRma(length);
    adx ??= makeRma(isMissing(args[1]) ? length : num(args, 1));
    const up = candle.high - previousHigh;
    const down = previousLow - candle.low;
    previousHigh = candle.high;
    previousLow = candle.low;
    const smoothRange = range(trueRange(context));
    const plusMove = plus(up > down && up > 0 ? up : 0);
    const minusMove = minus(down > up && down > 0 ? down : 0);
    const plusIndex = (100 * plusMove) / smoothRange;
    const minusIndex = (100 * minusMove) / smoothRange;
    const total = plusIndex + minusIndex;
    const strength = adx(
      total === 0 ? 0 : Math.abs(plusIndex - minusIndex) / total,
    );
    return [plusIndex, minusIndex, 100 * strength];
  };
};

const keltnerKernel = (): Impl => {
  let middle: Step | undefined;
  let range: Step | undefined;
  return (args, context) => {
    const length = num(args, 1);
    middle ??= makeEma(length);
    range ??= makeRma(length);
    const center = middle(num(args, 0));
    const band = range(trueRange(context)) * num(args, 2);
    return [center, center + band, center - band];
  };
};

const bandWidthKernel = (): Impl => {
  let basis: Step | undefined;
  let deviation: Step | undefined;
  return (args) => {
    const length = num(args, 1);
    basis ??= makeSma(length);
    deviation ??= makeStdev(length, true);
    const middle = basis(num(args, 0));
    return (2 * num(args, 2) * deviation(num(args, 0))) / middle;
  };
};

const channelKernel = (): Impl => {
  let high: Step | undefined;
  let low: Step | undefined;
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return [MISSING, MISSING, MISSING];
    high ??= makeHighest(num(args, 0));
    low ??= makeLowest(num(args, 0));
    const top = high(candle.high);
    const bottom = low(candle.low);
    return [top, (top + bottom) / 2, bottom];
  };
};

const cloudKernel = (): Impl => {
  const lengths = [9, 26, 52];
  const highs: Step[] = [];
  const lows: Step[] = [];
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return [MISSING, MISSING, MISSING, MISSING];
    if (highs.length === 0) {
      lengths.forEach((fallback, index) => {
        const length = isMissing(args[index]) ? fallback : num(args, index);
        highs.push(makeHighest(length));
        lows.push(makeLowest(length));
      });
    }
    const mid = (index: number): number =>
      ((highs[index]?.(candle.high) ?? MISSING) +
        (lows[index]?.(candle.low) ?? MISSING)) /
      2;
    const conversion = mid(0);
    const base = mid(1);
    return [conversion, base, (conversion + base) / 2, mid(2)];
  };
};

const flowKernel =
  (
    accumulate: (
      candle: {
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
      },
      previousClose: number,
    ) => number,
  ): (() => Impl) =>
  () => {
    let total = 0;
    let previousClose = MISSING;
    return (_args, context) => {
      const candle = context.runtime.candles[context.bar];
      if (!candle) return MISSING;
      const step = accumulate(candle, previousClose);
      if (!Number.isNaN(step)) total += step;
      previousClose = candle.close;
      return total;
    };
  };

const volumeShare = (candle: {
  high: number;
  low: number;
  close: number;
  volume: number;
}): number =>
  candle.high === candle.low
    ? 0
    : ((candle.close - candle.low - (candle.high - candle.close)) /
        (candle.high - candle.low)) *
      candle.volume;

const chaikinKernel = (): Impl => {
  let flow: Step | undefined;
  let volume: Step | undefined;
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return MISSING;
    const length = num(args, 0);
    flow ??= makeSma(length);
    volume ??= makeSma(length);
    return flow(volumeShare(candle)) / volume(candle.volume);
  };
};

export const moreIndicatorFunctions: FunctionSpec[] = [
  define(
    'alma',
    'Arnaud Legoux moving average',
    [
      SOURCE,
      LENGTH,
      optional('offset', NUMBER, 'param'),
      optional('sigma', NUMBER, 'param'),
    ],
    NUMBER,
    almaKernel,
  ),
  define(
    'swma',
    'Symmetrically weighted moving average of the last 4 values',
    [SOURCE],
    NUMBER,
    () => {
      let window: ReturnType<typeof windowOf> | undefined;
      return (args) => {
        window ??= windowOf(4);
        const last = window.push(num(args, 0));
        return !window.full() || last.some((item) => Number.isNaN(item))
          ? MISSING
          : ((last[0] ?? 0) +
              2 * (last[1] ?? 0) +
              2 * (last[2] ?? 0) +
              (last[3] ?? 0)) /
              6;
      };
    },
  ),
  define(
    'dema',
    'Double exponential moving average',
    [SOURCE, LENGTH],
    NUMBER,
    () => {
      let first: Step | undefined;
      let second: Step | undefined;
      return (args) => {
        first ??= makeEma(num(args, 1));
        second ??= makeEma(num(args, 1));
        const one = first(num(args, 0));
        return 2 * one - second(one);
      };
    },
  ),
  define(
    'tema',
    'Triple exponential moving average',
    [SOURCE, LENGTH],
    NUMBER,
    () => {
      let first: Step | undefined;
      let second: Step | undefined;
      let third: Step | undefined;
      return (args) => {
        first ??= makeEma(num(args, 1));
        second ??= makeEma(num(args, 1));
        third ??= makeEma(num(args, 1));
        const one = first(num(args, 0));
        const two = second(one);
        return 3 * one - 3 * two + third(two);
      };
    },
  ),
  windowed('variance', 'Variance over the last bars', [], (values) => {
    const mean = average(values);
    return average(values.map((value) => (value - mean) ** 2));
  }),
  windowed(
    'meanDeviation',
    'Mean absolute deviation over the last bars',
    [],
    (values) => {
      const mean = average(values);
      return average(values.map((value) => Math.abs(value - mean)));
    },
  ),
  windowed('windowMedian', 'Median over the last bars', [], (values) =>
    percentile(values, 0.5),
  ),
  windowed(
    'windowMode',
    'Most frequent value over the last bars',
    [],
    (values) => {
      const counts = new Map<number, number>();
      for (const value of values)
        counts.set(value, (counts.get(value) ?? 0) + 1);
      let best = MISSING;
      let top = 0;
      for (const [value, count] of counts) {
        if (count > top || (count === top && value < best)) {
          best = value;
          top = count;
        }
      }
      return best;
    },
  ),
  windowed(
    'percentile',
    'Value below which a percentage of the last bars fall, with interpolation',
    [required('percent', NUMBER, 'param')],
    (values, args) => percentile(values, toNumber(args[2]) / 100),
  ),
  define(
    'percentRank',
    'Percentage of the previous bars at or below the current value',
    [SOURCE, LENGTH],
    NUMBER,
    () => {
      let window: ReturnType<typeof windowOf> | undefined;
      return (args) => {
        const length = num(args, 1);
        window ??= windowOf(length + 1);
        const values = window.push(num(args, 0));
        if (!window.full()) return MISSING;
        const current = values[values.length - 1] ?? MISSING;
        const below = values
          .slice(0, -1)
          .filter((value) => value <= current).length;
        return (100 * below) / length;
      };
    },
  ),
  define(
    'correlation',
    'Correlation between two series over the last bars',
    [required('first', NUMBER), required('second', NUMBER), LENGTH],
    NUMBER,
    correlationKernel,
  ),
  define(
    'cmo',
    'Chande momentum oscillator',
    [SOURCE, LENGTH],
    NUMBER,
    cmoKernel,
  ),
  define(
    'tsi',
    'True strength index',
    [SOURCE, required('short', INT, 'param'), required('long', INT, 'param')],
    NUMBER,
    tsiKernel,
  ),
  define('wpr', 'Williams percent range', [LENGTH], NUMBER, williamsKernel),
  define(
    'cog',
    'Center of gravity oscillator',
    [SOURCE, LENGTH],
    NUMBER,
    gravityKernel,
  ),
  define(
    'dmi',
    'Directional movement: (plus index, minus index, trend strength)',
    [required('length', INT, 'param'), optional('smoothing', INT, 'param')],
    tupleOf([NUMBER, NUMBER, NUMBER]),
    directionalKernel,
  ),
  define(
    'keltner',
    'Keltner channel: (middle, upper, lower)',
    [SOURCE, LENGTH, required('mult', NUMBER, 'param')],
    tupleOf([NUMBER, NUMBER, NUMBER]),
    keltnerKernel,
  ),
  define(
    'bollingerWidth',
    'Width of the Bollinger bands relative to their middle',
    [SOURCE, LENGTH, required('mult', NUMBER, 'param')],
    NUMBER,
    bandWidthKernel,
  ),
  define(
    'donchian',
    'Donchian channel: (upper, middle, lower)',
    [LENGTH],
    tupleOf([NUMBER, NUMBER, NUMBER]),
    channelKernel,
  ),
  define(
    'ichimoku',
    'Ichimoku lines: (conversion, base, span A, span B), not displaced',
    [
      optional('conversion', INT, 'param'),
      optional('base', INT, 'param'),
      optional('spanB', INT, 'param'),
    ],
    tupleOf([NUMBER, NUMBER, NUMBER, NUMBER]),
    cloudKernel,
  ),
  define('cmf', 'Chaikin money flow', [LENGTH], NUMBER, chaikinKernel),
  define(
    'accDist',
    'Accumulation and distribution line',
    [],
    NUMBER,
    flowKernel((candle) => volumeShare(candle)),
  ),
  define(
    'pvt',
    'Price volume trend',
    [],
    NUMBER,
    flowKernel((candle, previous) =>
      Number.isNaN(previous)
        ? MISSING
        : ((candle.close - previous) / previous) * candle.volume,
    ),
  ),
  define(
    'consecutive',
    'Number of bars in a row where a condition has been true',
    [required('condition', BOOL)],
    INT,
    () => {
      let count = 0;
      return (args) => {
        count = args[0] === true ? count + 1 : 0;
        return count;
      };
    },
  ),
];
