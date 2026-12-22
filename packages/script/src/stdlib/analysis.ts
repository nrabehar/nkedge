import type { Impl } from '../runtime/context';
import { isMissing, MISSING } from '../runtime/value';
import { BOOL, INT, NUMBER } from '../semantic/types';
import {
  average,
  define,
  LENGTH,
  SOURCE,
  sum,
  windowed,
  windowOf,
} from './indicators-more';
import { makeLag } from './kernels';
import { num } from './indicators';
import { required, type FunctionSpec } from './spec';

const deviations = (values: readonly number[]): number[] => {
  const mean = average(values);
  return values.map((value) => value - mean);
};

const moment = (values: readonly number[], power: number): number =>
  average(deviations(values).map((value) => value ** power));

const regression = (values: readonly number[]) => {
  const count = values.length;
  const xs = values.map((_, index) => index);
  const meanX = average(xs);
  const meanY = average(values);
  let cross = 0;
  let spreadX = 0;
  let spreadY = 0;
  values.forEach((value, index) => {
    const x = index - meanX;
    const y = value - meanY;
    cross += x * y;
    spreadX += x * x;
    spreadY += y * y;
  });
  const slope = spreadX === 0 ? MISSING : cross / spreadX;
  return {
    slope,
    intercept: meanY - slope * meanX,
    last: meanY + slope * (count - 1 - meanX),
    rsquared:
      spreadX === 0 || spreadY === 0
        ? MISSING
        : cross ** 2 / (spreadX * spreadY),
  };
};

const pairWindows = (): ((
  a: number,
  b: number,
  length: number,
) => [number[], number[]] | undefined) => {
  let first: ReturnType<typeof windowOf> | undefined;
  let second: ReturnType<typeof windowOf> | undefined;
  return (a, b, length) => {
    first ??= windowOf(length);
    second ??= windowOf(length);
    const left = [...first.push(a)];
    const right = [...second.push(b)];
    return !first.full() || [...left, ...right].some(Number.isNaN)
      ? undefined
      : [left, right];
  };
};

const covariance = (a: readonly number[], b: readonly number[]): number => {
  const meanA = average(a);
  const meanB = average(b);
  return average(
    a.map((value, index) => (value - meanA) * ((b[index] ?? MISSING) - meanB)),
  );
};

const covarianceKernel = (): Impl => {
  const pair = pairWindows();
  return (args) => {
    const windows = pair(num(args, 0), num(args, 1), num(args, 2));
    return windows ? covariance(windows[0], windows[1]) : MISSING;
  };
};

const betaKernel = (): Impl => {
  const pair = pairWindows();
  return (args) => {
    const windows = pair(num(args, 0), num(args, 1), num(args, 2));
    if (!windows) return MISSING;
    const spread = covariance(windows[1], windows[1]);
    return spread === 0 ? MISSING : covariance(windows[0], windows[1]) / spread;
  };
};

const autocorrKernel = (): Impl => {
  let window: ReturnType<typeof windowOf> | undefined;
  return (args) => {
    const length = num(args, 1);
    const lag = num(args, 2);
    window ??= windowOf(length + lag);
    const values = [...window.push(num(args, 0))];
    if (!window.full() || values.some(Number.isNaN)) return MISSING;
    const head = values.slice(0, length);
    const tail = values.slice(lag);
    const spread = Math.sqrt(covariance(head, head) * covariance(tail, tail));
    return spread === 0 ? MISSING : covariance(head, tail) / spread;
  };
};

const valueWhenKernel = (): Impl => {
  const seen: number[] = [];
  return (args) => {
    if (!isMissing(args[0]) && args[0] === true) seen.push(num(args, 1));
    return seen[seen.length - 1 - Math.trunc(num(args, 2))] ?? MISSING;
  };
};

const drawdownKernel = (): Impl => {
  let window: ReturnType<typeof windowOf> | undefined;
  return (args) => {
    window ??= windowOf(num(args, 1));
    const values = window.push(num(args, 0));
    if (!window.full() || values.some(Number.isNaN)) return MISSING;
    let peak = -Infinity;
    let worst = 0;
    for (const value of values) {
      peak = Math.max(peak, value);
      worst = Math.min(worst, peak === 0 ? 0 : (value - peak) / peak);
    }
    return worst;
  };
};

const lagged = (
  name: string,
  summary: string,
  measure: (current: number, past: number) => number,
): FunctionSpec =>
  define(name, summary, [SOURCE, LENGTH], NUMBER, () => {
    let lag: ((value: number) => number) | undefined;
    return (args) => {
      lag ??= makeLag(num(args, 1));
      const value = num(args, 0);
      return measure(value, lag(value));
    };
  });

const PAIR = [required('first', NUMBER), required('second', NUMBER), LENGTH];

export const analysisFunctions: FunctionSpec[] = [
  lagged(
    'momentum',
    'Difference between the value and its value some bars ago',
    (now, past) => now - past,
  ),
  lagged('roc', 'Rate of change in percent over some bars', (now, past) =>
    past === 0 ? MISSING : (100 * (now - past)) / Math.abs(past),
  ),
  lagged('logReturn', 'Natural-log return over some bars', (now, past) =>
    now > 0 && past > 0 ? Math.log(now / past) : MISSING,
  ),
  windowed(
    'range',
    'Highest minus lowest value of the last bars',
    [],
    (values) => Math.max(...values) - Math.min(...values),
  ),
  windowed(
    'normalize',
    'Position of the current value between the lowest (0) and highest (1) of the last bars',
    [],
    (values) => {
      const low = Math.min(...values);
      const high = Math.max(...values);
      return high === low
        ? 0.5
        : ((values[values.length - 1] ?? MISSING) - low) / (high - low);
    },
  ),
  windowed(
    'zscore',
    'How many standard deviations the value sits from the mean of the last bars',
    [],
    (values) => {
      const spread = Math.sqrt(moment(values, 2));
      return spread === 0
        ? MISSING
        : ((values[values.length - 1] ?? MISSING) - average(values)) / spread;
    },
  ),
  windowed(
    'skewness',
    'Asymmetry of the distribution of the last bars',
    [],
    (values) => {
      const spread = moment(values, 2) ** 1.5;
      return spread === 0 ? MISSING : moment(values, 3) / spread;
    },
  ),
  windowed(
    'kurtosis',
    'Excess kurtosis (tail weight) of the last bars',
    [],
    (values) => {
      const spread = moment(values, 2) ** 2;
      return spread === 0 ? MISSING : moment(values, 4) / spread - 3;
    },
  ),
  windowed(
    'slope',
    'Slope of the least-squares line over the last bars',
    [],
    (values) => regression(values).slope,
  ),
  windowed(
    'intercept',
    'Value where the least-squares line of the last bars starts',
    [],
    (values) => regression(values).intercept,
  ),
  windowed(
    'rsquared',
    'Share of the movement of the last bars explained by a straight line',
    [],
    (values) => regression(values).rsquared,
  ),
  windowed(
    'sharpe',
    'Mean over standard deviation of the last values, for a series of returns',
    [],
    (values) => {
      const spread = Math.sqrt(moment(values, 2));
      return spread === 0 ? MISSING : average(values) / spread;
    },
  ),
  windowed('sumOf', 'Total of the last bars', [], (values) => sum(values)),
  define(
    'covariance',
    'Covariance between two series over the last bars',
    PAIR,
    NUMBER,
    covarianceKernel,
  ),
  define(
    'beta',
    'Sensitivity of the first series to the second over the last bars',
    PAIR,
    NUMBER,
    betaKernel,
  ),
  define(
    'autocorrelation',
    'Correlation of a series with itself some bars earlier',
    [SOURCE, LENGTH, required('lag', INT, 'param')],
    NUMBER,
    autocorrKernel,
  ),
  define(
    'maxDrawdown',
    'Deepest fall from a peak, as a fraction, over the last bars',
    [SOURCE, LENGTH],
    NUMBER,
    drawdownKernel,
  ),
  define(
    'valueWhen',
    'Value of a series the nth most recent time a condition was true',
    [required('condition', BOOL), SOURCE, required('occurrence', INT, 'param')],
    NUMBER,
    valueWhenKernel,
  ),
];
