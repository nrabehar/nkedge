import { z } from 'zod';

export type ProviderType = string;

const RESOLUTION_UNITS: Readonly<Record<string, number>> = {
  S: 1,
  M: 60,
  H: 3600,
  D: 86_400,
  W: 604_800,
  MN: 2_678_400,
};

const RESOLUTION_PATTERN = /^(MN|T|S|M|H|D|W)([1-9]\d{0,5})$/;

export const parseResolution = (
  code: string,
): { unit: string; count: number } | undefined => {
  const match = RESOLUTION_PATTERN.exec(code);
  const unit = match?.[1];
  const count = match?.[2];
  return unit === undefined || count === undefined
    ? undefined
    : { unit, count: Number(count) };
};

export const isCalendarResolution = (code: string): boolean =>
  parseResolution(code)?.unit === 'MN';

export const tickCount = (code: string): number | undefined => {
  const parsed = parseResolution(code);
  return parsed?.unit === 'T' ? parsed.count : undefined;
};

export const resolutionSeconds = (code: string): number | undefined => {
  const parsed = parseResolution(code);
  const base = parsed ? RESOLUTION_UNITS[parsed.unit] : undefined;
  return parsed === undefined || base === undefined
    ? undefined
    : base * parsed.count;
};

export const resolutionSchema = z
  .string()
  .refine((code) => parseResolution(code) !== undefined, {
    message: 'unknown resolution',
  });
export type Resolution = string;

export const stepMs = (code: string): number => {
  const seconds = resolutionSeconds(code);
  if (seconds === undefined) throw new Error(`no fixed step for ${code}`);
  return seconds * 1000;
};

export const TICK_RESOLUTION: Resolution = 'T1';
export const SECOND_RESOLUTION: Resolution = 'S1';
export const LIVE_RESOLUTIONS: readonly Resolution[] = [
  TICK_RESOLUTION,
  SECOND_RESOLUTION,
];

interface Ohlc {
  open: string;
  high: string;
  low: string;
  close: string;
}

export interface Candle {
  time: Date;
  bid: Ohlc;
  ask: Ohlc;
  volume: number;
}

export type MarketStatus = 'open' | 'closed' | 'unknown';

export interface InstrumentInfo {
  symbol: string;
  name: string;
  type: string;
  status: MarketStatus;
}

interface TradingSession {
  day: string;
  ranges: string[];
}

export interface InstrumentDetails {
  currency?: string;
  status: MarketStatus;
  timezone?: string;
  sessions: TradingSession[];
}

export interface Quote {
  symbol: string;
  time: Date;
  bid: number;
  ask: number;
}

export interface CandleRequest {
  symbol: string;
  resolution: Resolution;
  from: Date;
  to: Date;
}
