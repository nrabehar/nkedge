import type {
  Candle,
  CandleRequest,
  InstrumentInfo,
  Quote,
} from '#/market-data/market-data.types';

export interface MarketDataProvider {
  testConnection(): Promise<void>;
  listInstruments(search?: string): Promise<InstrumentInfo[]>;
  candles(request: CandleRequest): AsyncGenerator<Candle[]>;
  quotes?(
    symbols: readonly string[],
    signal: AbortSignal,
  ): AsyncGenerator<Quote>;
  dispose(): Promise<void>;
}
