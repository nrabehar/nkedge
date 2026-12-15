import { z } from 'zod';

export const providerTypeSchema = z.enum(['capital', 'oanda']);
export type ProviderType = z.infer<typeof providerTypeSchema>;

export const resolutionSchema = z.enum([
  'M1',
  'M5',
  'M15',
  'M30',
  'H1',
  'H4',
  'D1',
  'W1',
]);
export type Resolution = z.infer<typeof resolutionSchema>;

export const RESOLUTION_SECONDS: Record<Resolution, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14_400,
  D1: 86_400,
  W1: 604_800,
};

export const environmentSchema = z.enum(['demo', 'live']);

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

export interface CandleRequest {
  symbol: string;
  resolution: Resolution;
  from: Date;
  to: Date;
}
