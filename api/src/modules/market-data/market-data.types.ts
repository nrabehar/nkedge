import { z } from 'zod';

export type ProviderType = string;

const RESOLUTION_UNITS: Readonly<Record<string, number>> = {
  S: 1,
  M: 60,
  H: 3600,
  D: 86_400,
  W: 604_800,
};

export const resolutionSeconds = (code: string): number | undefined => {
  const match = /^([A-Z])([1-9]\d{0,5})$/.exec(code);
  const unit = match?.[1];
  const count = match?.[2];
  if (unit === undefined || count === undefined) return undefined;
  const base = RESOLUTION_UNITS[unit];
  return base === undefined ? undefined : base * Number(count);
};

export const resolutionSchema = z
  .string()
  .refine((code) => resolutionSeconds(code) !== undefined, {
    message: 'unknown resolution',
  });
export type Resolution = string;

export const stepMs = (code: string): number => {
  const seconds = resolutionSeconds(code);
  if (seconds === undefined) throw new Error(`unknown resolution ${code}`);
  return seconds * 1000;
};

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

export interface InstrumentInfo {
  symbol: string;
  name: string;
  type: string;
  tradeable: boolean;
}

type MarketStatus = 'open' | 'closed' | 'unknown';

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
