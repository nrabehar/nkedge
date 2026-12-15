import type {
  Candle,
  CandleRequest,
  InstrumentInfo,
} from '#/market-data/market-data.types';

export interface MarketDataProvider {
  testConnection(): Promise<void>;
  listInstruments(search?: string): Promise<InstrumentInfo[]>;
  candles(request: CandleRequest): AsyncGenerator<Candle[]>;
  dispose(): Promise<void>;
}
