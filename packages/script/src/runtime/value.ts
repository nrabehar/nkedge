export type Value = number | boolean | string | null | undefined | Value[];

export const MISSING = Number.NaN;

export const isMissing = (value: Value): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === 'number' && Number.isNaN(value));

export const toNumber = (value: Value): number =>
  typeof value === 'number' ? value : MISSING;

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SymbolInfo {
  ticker: string;
  mintick: number;
  timeframeSeconds: number;
  currency: string;
  timezone: string;
}

export const DEFAULT_SYMBOL: SymbolInfo = {
  ticker: 'SYMBOL',
  mintick: 0.01,
  timeframeSeconds: 60,
  currency: 'USD',
  timezone: 'UTC',
};
