import { MISSING } from '../runtime/value';

export type Step = (value: number) => number;

export const makeSma = (length: number): Step => {
  const window: number[] = [];
  return (value) => {
    window.push(value);
    if (window.length > length) window.shift();
    if (window.length < length) return MISSING;
    let total = 0;
    for (const item of window) total += item;
    return total / length;
  };
};

export const makeEma = (length: number): Step => {
  const alpha = 2 / (length + 1);
  let previous = MISSING;
  return (value) => {
    previous = Number.isNaN(previous)
      ? value
      : alpha * value + (1 - alpha) * previous;
    return previous;
  };
};

export const makeRma = (length: number): Step => {
  const alpha = 1 / length;
  const seed = makeSma(length);
  let previous = MISSING;
  return (value) => {
    const seeded = seed(value);
    previous = Number.isNaN(previous)
      ? seeded
      : alpha * value + (1 - alpha) * previous;
    return previous;
  };
};

export const makeWma = (length: number): Step => {
  const window: number[] = [];
  const norm = (length * (length + 1)) / 2;
  return (value) => {
    window.push(value);
    if (window.length > length) window.shift();
    if (window.length < length) return MISSING;
    let total = 0;
    for (let index = 0; index < length; index += 1) {
      total += (window[index] ?? MISSING) * (index + 1);
    }
    return total / norm;
  };
};

export const makeHma = (length: number): Step => {
  const half = makeWma(Math.max(1, Math.floor(length / 2)));
  const full = makeWma(length);
  const smooth = makeWma(Math.max(1, Math.floor(Math.sqrt(length))));
  return (value) => smooth(2 * half(value) - full(value));
};

export const makeStdev = (length: number, biased: boolean): Step => {
  const window: number[] = [];
  return (value) => {
    window.push(value);
    if (window.length > length) window.shift();
    if (window.length < length) return MISSING;
    let mean = 0;
    for (const item of window) mean += item;
    mean /= length;
    let squares = 0;
    for (const item of window) squares += (item - mean) ** 2;
    const divisor = biased ? length : length - 1;
    return divisor > 0 ? Math.sqrt(squares / divisor) : MISSING;
  };
};

const makeWindow = (length: number) => {
  const window: number[] = [];
  return {
    push(value: number): number[] {
      window.push(value);
      if (window.length > length) window.shift();
      return window;
    },
    ready: () => window.length >= length,
  };
};

export const makeHighest = (length: number): Step => {
  const window = makeWindow(length);
  return (value) => {
    const values = window.push(value);
    if (!window.ready()) return MISSING;
    let best = MISSING;
    for (const item of values) {
      if (!Number.isNaN(item) && (Number.isNaN(best) || item > best))
        best = item;
    }
    return best;
  };
};

export const makeLowest = (length: number): Step => {
  const window = makeWindow(length);
  return (value) => {
    const values = window.push(value);
    if (!window.ready()) return MISSING;
    let best = MISSING;
    for (const item of values) {
      if (!Number.isNaN(item) && (Number.isNaN(best) || item < best))
        best = item;
    }
    return best;
  };
};

export const makeExtremeBars = (length: number, isHigh: boolean): Step => {
  const window = makeWindow(length);
  return (value) => {
    const values = window.push(value);
    if (!window.ready()) return MISSING;
    let bestIndex = -1;
    let best = MISSING;
    values.forEach((item, index) => {
      if (Number.isNaN(item)) return;
      const better = isHigh ? item >= best : item <= best;
      if (bestIndex < 0 || better) {
        best = item;
        bestIndex = index;
      }
    });
    return bestIndex < 0 ? MISSING : bestIndex - (values.length - 1);
  };
};

export const makeLag = (length: number): ((value: number) => number) => {
  const window: number[] = [];
  return (value) => {
    window.push(value);
    const lagged =
      window.length > length
        ? (window[window.length - 1 - length] ?? MISSING)
        : MISSING;
    if (window.length > length + 1) window.shift();
    return lagged;
  };
};

export const makeLinreg = (length: number, offset: number): Step => {
  const window = makeWindow(length);
  return (value) => {
    const values = window.push(value);
    if (!window.ready()) return MISSING;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    values.forEach((item, index) => {
      sumX += index;
      sumY += item;
      sumXY += index * item;
      sumXX += index * index;
    });
    const denominator = length * sumXX - sumX * sumX;
    if (denominator === 0) return MISSING;
    const slope = (length * sumXY - sumX * sumY) / denominator;
    const intercept = (sumY - slope * sumX) / length;
    return intercept + slope * (length - 1 - offset);
  };
};
