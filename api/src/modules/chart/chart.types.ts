import type { PriceSide } from './chart.schemas';

export interface ChartCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  end?: number;
}

export interface CandleSeries {
  instrument: string;
  resolution: string;
  price: PriceSide;
  candles: ChartCandle[];
}

export interface InstrumentSummary {
  id: string;
  symbol: string;
  name: string;
  type: string;
  source: string;
  provider: string;
  logo?: string;
}

export type { InstrumentDetails } from '#/market-data/market-data.types';
