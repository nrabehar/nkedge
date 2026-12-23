import type { Candle, SymbolInfo, Value } from '../runtime/value';
import {
  ALLOWS,
  FILLS,
  SIZINGS,
  type StrategySettings,
} from '../semantic/strategy-settings';

export class RequestError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

type Params = Record<string, Value>;
type Frames = Record<number, Candle[]>;

export interface Market {
  source: string;
  candles: Candle[];
  step: number;
  params: Params;
  symbol: Partial<SymbolInfo>;
  frames: Frames;
  live: boolean;
}

export type Request =
  | { command: 'check'; source: string; step: number; params: Params }
  | ({ command: 'run' } & Market)
  | ({ command: 'backtest'; strategy: Partial<StrategySettings> } & Market)
  | ({
      command: 'optimize';
      strategy: Partial<StrategySettings>;
      grid: Record<string, Value[]>;
      metric: string;
      top: number;
      validation: number;
    } & Market)
  | { command: 'convert'; source: string }
  | { command: 'export'; source: string; target: 'pine' | 'mql5' };

type Dictionary = Record<string, unknown>;

const isDictionary = (value: unknown): value is Dictionary =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const fail = (path: string, expected: string): never => {
  throw new RequestError('bad-request', `${path} must be ${expected}`);
};

const dictionary = (value: unknown, path: string): Dictionary =>
  isDictionary(value) ? value : fail(path, 'an object');

const text = (value: unknown, path: string): string =>
  typeof value === 'string' ? value : fail(path, 'a string');

const finite = (value: unknown, path: string): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? value
    : fail(path, 'a finite number');

const optionalNumber = (
  source: Dictionary,
  key: string,
  fallback: number,
): number => (source[key] === undefined ? fallback : finite(source[key], key));

const scalar = (value: unknown, path: string): Value => {
  if (
    value === null ||
    typeof value === 'number' ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  return fail(path, 'a number, string, boolean or null');
};

const params = (value: unknown, path: string): Params => {
  if (value === undefined) return {};
  const result: Params = {};
  for (const [key, item] of Object.entries(dictionary(value, path))) {
    result[key] = scalar(item, `${path}.${key}`);
  }
  return result;
};

const list = (value: unknown, path: string): unknown[] =>
  Array.isArray(value) ? value : fail(path, 'a list');

const candle = (value: unknown, path: string): Candle => {
  const item = dictionary(value, path);
  return {
    time: finite(item.time, `${path}.time`) * 1000,
    open: finite(item.open, `${path}.open`),
    high: finite(item.high, `${path}.high`),
    low: finite(item.low, `${path}.low`),
    close: finite(item.close, `${path}.close`),
    volume:
      item.volume === undefined ? 0 : finite(item.volume, `${path}.volume`),
  };
};

const candles = (value: unknown, path: string): Candle[] =>
  list(value, path).map((item, index) => candle(item, `${path}[${index}]`));

const frames = (value: unknown): Frames => {
  if (value === undefined) return {};
  const result: Frames = {};
  for (const [key, item] of Object.entries(dictionary(value, 'frames'))) {
    const frame = Number(key);
    if (!Number.isInteger(frame) || frame === 0) {
      fail('frames', 'keyed by seconds, or by minus a number of months');
    }
    result[frame] = candles(item, `frames.${key}`);
  }
  return result;
};

const symbol = (value: unknown): Partial<SymbolInfo> => {
  if (value === undefined) return {};
  const item = dictionary(value, 'symbol');
  const result: Partial<SymbolInfo> = {};
  if (item.ticker !== undefined)
    result.ticker = text(item.ticker, 'symbol.ticker');
  if (item.currency !== undefined) {
    result.currency = text(item.currency, 'symbol.currency');
  }
  if (item.mintick !== undefined) {
    result.mintick = finite(item.mintick, 'symbol.mintick');
  }
  return result;
};

const STRATEGY_NUMBERS = [
  'capital',
  'commission',
  'slippage',
  'size',
  'pyramiding',
  'leverage',
  'maxDrawdown',
  'maxDailyLoss',
  'maxLossStreak',
  'maxDailyOrders',
  'maintenance',
] as const;

const choice = <T extends string>(
  options: readonly T[],
  value: unknown,
  path: string,
): T =>
  options.find((option) => option === value) ??
  fail(path, options.join(' or '));

const strategy = (value: unknown): Partial<StrategySettings> => {
  if (value === undefined) return {};
  const item = dictionary(value, 'strategy');
  const known = new Set<string>([
    ...STRATEGY_NUMBERS,
    'sizing',
    'fill',
    'allow',
  ]);
  for (const key of Object.keys(item)) {
    if (!known.has(key)) fail(`strategy.${key}`, 'a known strategy property');
  }
  const result: Partial<StrategySettings> = {};
  for (const key of STRATEGY_NUMBERS) {
    if (item[key] !== undefined)
      result[key] = finite(item[key], `strategy.${key}`);
  }
  if (item.sizing !== undefined) {
    result.sizing = choice(SIZINGS, item.sizing, 'strategy.sizing');
  }
  if (item.fill !== undefined) {
    result.fill = choice(FILLS, item.fill, 'strategy.fill');
  }
  if (item.allow !== undefined) {
    result.allow = choice(ALLOWS, item.allow, 'strategy.allow');
  }
  return result;
};

const grid = (value: unknown): Record<string, Value[]> => {
  const result: Record<string, Value[]> = {};
  for (const [key, item] of Object.entries(dictionary(value, 'grid'))) {
    const values = list(item, `grid.${key}`).map((entry, index) =>
      scalar(entry, `grid.${key}[${index}]`),
    );
    if (values.length === 0) fail(`grid.${key}`, 'a non-empty list');
    result[key] = values;
  }
  if (Object.keys(result).length === 0) fail('grid', 'not empty');
  return result;
};

const market = (body: Dictionary): Market => {
  const step = optionalNumber(body, 'step', 60);
  return {
    source: text(body.source, 'source'),
    candles: candles(body.candles ?? [], 'candles'),
    step,
    params: params(body.params, 'params'),
    symbol: { ...symbol(body.symbol), timeframeSeconds: step },
    frames: frames(body.frames),
    live: body.live === true,
  };
};

export const parseRequest = (raw: unknown): Request => {
  const body = dictionary(raw, 'request');
  const command = text(body.command, 'command');
  switch (command) {
    case 'check':
      return {
        command,
        source: text(body.source, 'source'),
        step: optionalNumber(body, 'step', 60),
        params: params(body.params, 'params'),
      };
    case 'run':
      return { command, ...market(body) };
    case 'backtest':
      return { command, strategy: strategy(body.strategy), ...market(body) };
    case 'optimize':
      return {
        command,
        strategy: strategy(body.strategy),
        grid: grid(body.grid),
        metric: text(body.metric ?? 'netProfit', 'metric'),
        top: optionalNumber(body, 'top', 10),
        validation: optionalNumber(body, 'validation', 0),
        ...market(body),
      };
    case 'convert':
      return { command, source: text(body.source, 'source') };
    case 'export': {
      const target = text(body.target, 'target');
      if (target !== 'pine' && target !== 'mql5') {
        return fail('target', 'pine or mql5');
      }
      return { command, source: text(body.source, 'source'), target };
    }
    default:
      throw new RequestError('unknown-command', `Unknown command '${command}'`);
  }
};
