import type { CallContext, Impl } from '../runtime/context';
import { isMissing, MISSING, toNumber, type Value } from '../runtime/value';
import { BOOL, INT, NUMBER, tupleOf } from '../semantic/types';
import {
  makeEma,
  makeExtremeBars,
  makeHighest,
  makeHma,
  makeLag,
  makeLinreg,
  makeLowest,
  makeRma,
  makeSma,
  makeStdev,
  makeWma,
  type Step,
} from './kernels';
import {
  optional,
  required,
  type FunctionSpec,
  type ParamSpec,
  type ValueSpec,
} from './spec';

export const num = (args: readonly Value[], index: number): number =>
  toNumber(args[index]);

export const trueRange = (context: CallContext): number => {
  const candles = context.runtime.candles;
  const current = candles[context.bar];
  if (!current) return MISSING;
  const previous = candles[context.bar - 1];
  if (!previous) return current.high - current.low;
  return Math.max(
    current.high - current.low,
    Math.abs(current.high - previous.close),
    Math.abs(current.low - previous.close),
  );
};

const SUMMARIES: Readonly<Record<string, string>> = {
  sma: 'Simple moving average',
  ema: 'Exponential moving average',
  wilder: "Wilder's smoothed moving average",
  wma: 'Weighted moving average',
  hma: 'Hull moving average',
  vwma: 'Volume-weighted moving average',
  highest: 'Highest value over the last bars',
  lowest: 'Lowest value over the last bars',
  highestBar: 'Bars since the highest value (0 or negative)',
  lowestBar: 'Bars since the lowest value (0 or negative)',
  change: 'Difference with the value some bars ago',
  rate: 'Percentage change over some bars',
  stdev: 'Standard deviation over the last bars',
  linreg: 'Linear regression value',
  spread: 'Highest minus lowest over the last bars',
  rsi: 'Relative strength index',
  atr: 'Average true range',
  cci: 'Commodity channel index',
  stoch: 'Stochastic oscillator',
  mfi: 'Money flow index',
  macd: 'Moving average convergence divergence: (line, signal, histogram)',
  bollinger: 'Bollinger bands: (middle, upper, lower)',
  supertrend: 'Supertrend: (value, direction) where direction is -1 up, 1 down',
  psar: 'Parabolic SAR: stop-and-reverse level that accelerates with the trend',
  running: 'Running total since the first bar',
  obv: 'On-balance volume',
  vwap: 'Volume-weighted average price, reset every day',
  latest: 'Most recent value of a series at a bar where a condition was true',
  barsSince: 'Bars since a condition was last true',
  crossover: 'True when the first series crosses above the second',
  crossunder: 'True when the first series crosses below the second',
  crosses: 'True when the series cross in either direction',
  rising: 'True when the value is above all of the previous bars in the window',
  falling:
    'True when the value is below all of the previous bars in the window',
  pivotHigh: 'Price of a confirmed swing high, delivered when confirmed',
  pivotLow: 'Price of a confirmed swing low, delivered when confirmed',
};

const stateful = (
  name: string,
  params: readonly ParamSpec[],
  returns: FunctionSpec['returns'],
  create: () => Impl,
): FunctionSpec => ({
  name,
  category: 'indicators',
  summary: SUMMARIES[name] ?? '',
  params,
  returns,
  result: 'bar',
  stateful: true,
  create,
});

const sourceLength = [
  required('source', NUMBER),
  required('length', INT, 'param'),
];

const byLength = (
  name: string,
  make: (length: number, args: readonly Value[]) => Step,
  extra: readonly ParamSpec[] = [],
  defaultLength?: number,
): FunctionSpec =>
  stateful(
    name,
    [
      required('source', NUMBER),
      defaultLength === undefined
        ? required('length', INT, 'param')
        : optional('length', INT, 'param'),
      ...extra,
    ],
    NUMBER,
    () => {
      let step: Step | undefined;
      return (args) => {
        const length = isMissing(args[1]) ? (defaultLength ?? 1) : num(args, 1);
        step ??= make(length, args);
        return step(num(args, 0));
      };
    },
  );

const changeStep = (length: number): Step => {
  const lag = makeLag(length);
  return (value) => value - lag(value);
};

const rocStep = (length: number): Step => {
  const lag = makeLag(length);
  return (value) => {
    const previous = lag(value);
    return (100 * (value - previous)) / previous;
  };
};

const crossing = (
  name: string,
  test: (a: number, b: number, pa: number, pb: number) => boolean,
): FunctionSpec =>
  stateful(
    name,
    [required('first', NUMBER), required('second', NUMBER)],
    BOOL,
    () => {
      let previousFirst = MISSING;
      let previousSecond = MISSING;
      return (args) => {
        const first = num(args, 0);
        const second = num(args, 1);
        const result = test(first, second, previousFirst, previousSecond);
        previousFirst = first;
        previousSecond = second;
        return result;
      };
    },
  );

const trendCompare = (
  name: string,
  better: (current: number, other: number) => boolean,
): FunctionSpec =>
  stateful(name, sourceLength, BOOL, () => {
    const window: number[] = [];
    return (args) => {
      const length = num(args, 1);
      const value = num(args, 0);
      window.push(value);
      if (window.length > length + 1) window.shift();
      if (window.length < length + 1 || Number.isNaN(value)) return false;
      for (let index = 0; index < length; index += 1) {
        if (!better(value, window[index] ?? MISSING)) return false;
      }
      return true;
    };
  });

const pivot = (name: string, isHigh: boolean): FunctionSpec =>
  stateful(
    name,
    [
      required('source', NUMBER),
      required('left', INT, 'param'),
      required('right', INT, 'param'),
    ],
    NUMBER,
    () => {
      const window: number[] = [];
      return (args) => {
        const left = num(args, 1);
        const right = num(args, 2);
        const size = left + right + 1;
        window.push(num(args, 0));
        if (window.length > size) window.shift();
        if (window.length < size) return MISSING;
        const center = window[left] ?? MISSING;
        if (Number.isNaN(center)) return MISSING;
        for (let index = 0; index < size; index += 1) {
          if (index === left) continue;
          const other = window[index] ?? MISSING;
          if (Number.isNaN(other)) return MISSING;
          const beats = isHigh ? center > other : center < other;
          const ties = isHigh ? center >= other : center <= other;
          if (index < left ? !beats : !ties) return MISSING;
        }
        return center;
      };
    },
  );

const macdKernel = (): Impl => {
  let fast: Step | undefined;
  let slow: Step | undefined;
  let signal: Step | undefined;
  return (args) => {
    fast ??= makeEma(num(args, 1));
    slow ??= makeEma(num(args, 2));
    signal ??= makeEma(num(args, 3));
    const line = fast(num(args, 0)) - slow(num(args, 0));
    const signalLine = signal(line);
    return [line, signalLine, line - signalLine];
  };
};

const bollingerKernel = (): Impl => {
  let basis: Step | undefined;
  let deviation: Step | undefined;
  return (args) => {
    basis ??= makeSma(num(args, 1));
    deviation ??= makeStdev(num(args, 1), true);
    const middle = basis(num(args, 0));
    const spread = deviation(num(args, 0)) * num(args, 2);
    return [middle, middle + spread, middle - spread];
  };
};

const nz = (value: number): number => (Number.isNaN(value) ? 0 : value);

const supertrendKernel = (): Impl => {
  let atr: Step | undefined;
  let atrPrevious = MISSING;
  let upperPrevious = MISSING;
  let lowerPrevious = MISSING;
  let closePrevious = MISSING;
  let supertrendPrevious = MISSING;
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return [MISSING, MISSING];
    const factor = num(args, 0);
    atr ??= makeRma(num(args, 1));
    const atrValue = atr(trueRange(context));
    if (Number.isNaN(atrValue)) {
      closePrevious = candle.close;
      return [MISSING, MISSING];
    }
    const middle = (candle.high + candle.low) / 2;
    let upper = middle + factor * atrValue;
    let lower = middle - factor * atrValue;
    const prevLower = nz(lowerPrevious);
    const prevUpper = nz(upperPrevious);
    lower = lower > prevLower || closePrevious < prevLower ? lower : prevLower;
    upper = upper < prevUpper || closePrevious > prevUpper ? upper : prevUpper;
    let direction: number;
    if (Number.isNaN(atrPrevious)) direction = 1;
    else if (supertrendPrevious === prevUpper)
      direction = candle.close > upper ? -1 : 1;
    else direction = candle.close < lower ? 1 : -1;
    const value = direction === -1 ? lower : upper;
    atrPrevious = atrValue;
    upperPrevious = upper;
    lowerPrevious = lower;
    closePrevious = candle.close;
    supertrendPrevious = value;
    return [value, direction];
  };
};

const psarKernel = (): Impl => {
  let result = MISSING;
  let extreme = MISSING;
  let accel = MISSING;
  let below = false;
  return (args, context) => {
    const bar = context.bar;
    const candles = context.runtime.candles;
    const now = candles[bar];
    const prior = candles[bar - 1];
    if (!now || !prior) return MISSING;
    const start = isMissing(args[0]) ? 0.02 : num(args, 0);
    const increment = isMissing(args[1]) ? 0.02 : num(args, 1);
    const maximum = isMissing(args[2]) ? 0.2 : num(args, 2);
    if (bar === 1) {
      below = now.close > prior.close;
      extreme = below ? now.high : now.low;
      result = below ? prior.low : prior.high;
      accel = start;
      return result;
    }
    let first = false;
    result += accel * (extreme - result);
    if (below && result > now.low) {
      first = true;
      below = false;
      result = Math.max(now.high, extreme);
      extreme = now.low;
      accel = start;
    } else if (!below && result < now.high) {
      first = true;
      below = true;
      result = Math.min(now.low, extreme);
      extreme = now.high;
      accel = start;
    }
    if (!first) {
      if (below && now.high > extreme) {
        extreme = now.high;
        accel = Math.min(accel + increment, maximum);
      } else if (!below && now.low < extreme) {
        extreme = now.low;
        accel = Math.min(accel + increment, maximum);
      }
    }
    const before = candles[bar - 2];
    if (below) {
      result = Math.min(result, prior.low);
      if (before) result = Math.min(result, before.low);
    } else {
      result = Math.max(result, prior.high);
      if (before) result = Math.max(result, before.high);
    }
    return result;
  };
};

const stochKernel = (): Impl => {
  let high: Step | undefined;
  let low: Step | undefined;
  return (args) => {
    const length = num(args, 3);
    high ??= makeHighest(length);
    low ??= makeLowest(length);
    const top = high(num(args, 1));
    const bottom = low(num(args, 2));
    return (100 * (num(args, 0) - bottom)) / (top - bottom);
  };
};

const cciKernel = (): Impl => {
  let average: Step | undefined;
  const window: number[] = [];
  return (args) => {
    const length = num(args, 1);
    average ??= makeSma(length);
    const value = num(args, 0);
    const mean = average(value);
    window.push(value);
    if (window.length > length) window.shift();
    if (window.length < length) return MISSING;
    let deviation = 0;
    for (const item of window) deviation += Math.abs(item - mean);
    deviation /= length;
    return (value - mean) / (0.015 * deviation);
  };
};

const latestKernel = (): Impl => {
  const hits: number[] = [];
  return (args) => {
    if (args[1] === true) hits.push(num(args, 0));
    const nth = isMissing(args[2]) ? 0 : num(args, 2);
    return hits[hits.length - 1 - nth] ?? MISSING;
  };
};

const barsSinceKernel = (): Impl => {
  let count = MISSING;
  return (args) => {
    count = args[0] === true ? 0 : count + 1;
    return count;
  };
};

const cumKernel = (): Impl => {
  let total = 0;
  return (args) => {
    const value = num(args, 0);
    if (!Number.isNaN(value)) total += value;
    return total;
  };
};

const obvKernel = (): Impl => {
  let total = 0;
  let previousClose = MISSING;
  return (_args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return MISSING;
    if (!Number.isNaN(previousClose))
      total += Math.sign(candle.close - previousClose) * candle.volume;
    previousClose = candle.close;
    return total;
  };
};

const mfiKernel = (): Impl => {
  const positive: number[] = [];
  const negative: number[] = [];
  let previous = MISSING;
  return (args) => {
    const length = num(args, 1);
    const source = num(args, 0);
    const volume = num(args, 2);
    const flow = source * volume;
    const change = source - previous;
    previous = source;
    positive.push(change > 0 ? flow : 0);
    negative.push(change < 0 ? flow : 0);
    if (positive.length > length) {
      positive.shift();
      negative.shift();
    }
    if (positive.length < length || Number.isNaN(change)) return MISSING;
    const up = positive.reduce((sum, item) => sum + item, 0);
    const down = negative.reduce((sum, item) => sum + item, 0);
    return down === 0 ? 100 : 100 - 100 / (1 + up / down);
  };
};

const vwapKernel = (): Impl => {
  let day = Number.NaN;
  let weighted = 0;
  let volumeTotal = 0;
  return (args, context) => {
    const candle = context.runtime.candles[context.bar];
    if (!candle) return MISSING;
    const currentDay = Math.floor(candle.time / 86_400_000);
    if (currentDay !== day) {
      day = currentDay;
      weighted = 0;
      volumeTotal = 0;
    }
    weighted += num(args, 0) * candle.volume;
    volumeTotal += candle.volume;
    return volumeTotal === 0 ? MISSING : weighted / volumeTotal;
  };
};

const rsiKernel = (): Impl => {
  let up: Step | undefined;
  let down: Step | undefined;
  let previous = MISSING;
  return (args) => {
    const length = num(args, 1);
    up ??= makeRma(length);
    down ??= makeRma(length);
    const source = num(args, 0);
    const change = source - previous;
    previous = source;
    const gain = up(Number.isNaN(change) ? MISSING : Math.max(change, 0));
    const loss = down(Number.isNaN(change) ? MISSING : -Math.min(change, 0));
    if (Number.isNaN(gain) || Number.isNaN(loss)) return MISSING;
    if (loss === 0) return 100;
    if (gain === 0) return 0;
    return 100 - 100 / (1 + gain / loss);
  };
};

const atrKernel = (): Impl => {
  let step: Step | undefined;
  return (args, context) => {
    step ??= makeRma(num(args, 0));
    return step(trueRange(context));
  };
};

const noSource = [required('length', INT, 'param')];

export const indicatorFunctions: FunctionSpec[] = [
  byLength('sma', makeSma),
  byLength('ema', makeEma),
  byLength('wilder', makeRma),
  byLength('wma', makeWma),
  byLength('hma', makeHma),
  byLength('highest', makeHighest),
  byLength('lowest', makeLowest),
  byLength('highestBar', (length) => makeExtremeBars(length, true)),
  byLength('lowestBar', (length) => makeExtremeBars(length, false)),
  byLength('change', changeStep, [], 1),
  byLength('rate', rocStep, [], 1),
  byLength('stdev', (length, args) => makeStdev(length, args[2] !== false), [
    optional('biased', BOOL, 'param'),
  ]),
  byLength(
    'linreg',
    (length, args) => makeLinreg(length, isMissing(args[2]) ? 0 : num(args, 2)),
    [optional('offset', INT, 'param')],
  ),
  stateful('vwma', [...sourceLength], NUMBER, () => {
    let weighted: Step | undefined;
    let volume: Step | undefined;
    return (args, context) => {
      weighted ??= makeSma(num(args, 1));
      volume ??= makeSma(num(args, 1));
      const candle = context.runtime.candles[context.bar];
      const size = candle?.volume ?? MISSING;
      return weighted(num(args, 0) * size) / volume(size);
    };
  }),
  stateful('spread', sourceLength, NUMBER, () => {
    let high: Step | undefined;
    let low: Step | undefined;
    return (args) => {
      high ??= makeHighest(num(args, 1));
      low ??= makeLowest(num(args, 1));
      return high(num(args, 0)) - low(num(args, 0));
    };
  }),
  stateful('rsi', sourceLength, NUMBER, rsiKernel),
  stateful('atr', noSource, NUMBER, atrKernel),
  stateful('cci', sourceLength, NUMBER, cciKernel),
  stateful(
    'stoch',
    [
      required('source', NUMBER),
      required('high', NUMBER),
      required('low', NUMBER),
      required('length', INT, 'param'),
    ],
    NUMBER,
    stochKernel,
  ),
  stateful(
    'mfi',
    [
      required('source', NUMBER),
      required('length', INT, 'param'),
      required('volume', NUMBER),
    ],
    NUMBER,
    mfiKernel,
  ),
  stateful(
    'macd',
    [
      required('source', NUMBER),
      required('fast', INT, 'param'),
      required('slow', INT, 'param'),
      required('signal', INT, 'param'),
    ],
    tupleOf([NUMBER, NUMBER, NUMBER]),
    macdKernel,
  ),
  stateful(
    'bollinger',
    [
      required('source', NUMBER),
      required('length', INT, 'param'),
      required('mult', NUMBER, 'param'),
    ],
    tupleOf([NUMBER, NUMBER, NUMBER]),
    bollingerKernel,
  ),
  stateful(
    'supertrend',
    [required('factor', NUMBER, 'param'), required('length', INT, 'param')],
    tupleOf([NUMBER, INT]),
    supertrendKernel,
  ),
  stateful(
    'psar',
    [
      optional('start', NUMBER, 'param'),
      optional('increment', NUMBER, 'param'),
      optional('maximum', NUMBER, 'param'),
    ],
    NUMBER,
    psarKernel,
  ),
  stateful('running', [required('source', NUMBER)], NUMBER, cumKernel),
  stateful('obv', [], NUMBER, obvKernel),
  stateful('vwap', [required('source', NUMBER)], NUMBER, vwapKernel),
  stateful(
    'latest',
    [required('source', NUMBER), required('when', BOOL), optional('nth', INT)],
    NUMBER,
    latestKernel,
  ),
  stateful('barsSince', [required('condition', BOOL)], INT, barsSinceKernel),
  crossing('crossover', (a, b, pa, pb) => a > b && pa <= pb),
  crossing('crossunder', (a, b, pa, pb) => a < b && pa >= pb),
  crossing(
    'crosses',
    (a, b, pa, pb) => (a > b && pa <= pb) || (a < b && pa >= pb),
  ),
  trendCompare('rising', (current, other) => current > other),
  trendCompare('falling', (current, other) => current < other),
  pivot('pivotHigh', true),
  pivot('pivotLow', false),
];

export const indicatorValues: ValueSpec[] = [
  {
    name: 'trueRange',
    category: 'indicators',
    summary: 'True range of the current bar',
    type: NUMBER,
    qualifier: 'bar',
    read: trueRange,
  },
];
