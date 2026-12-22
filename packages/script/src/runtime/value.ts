export class RecordValue {
  readonly name: string;
  readonly fields: Value[];

  constructor(name: string, fields: Value[]) {
    this.name = name;
    this.fields = fields;
  }
}

export class MapValue {
  readonly entries: Map<string | number | boolean, Value>;

  constructor(entries: Map<string | number | boolean, Value> = new Map()) {
    this.entries = entries;
  }
}

export type Value =
  | MapValue
  | number
  | boolean
  | string
  | null
  | undefined
  | RecordValue
  | Value[];

export const plainValue = (
  value: Value,
): string | number | boolean | null | undefined =>
  value instanceof RecordValue ||
  value instanceof MapValue ||
  Array.isArray(value)
    ? undefined
    : value;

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
