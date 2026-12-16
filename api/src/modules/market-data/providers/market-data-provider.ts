import type {
  Candle,
  CandleRequest,
  InstrumentDetails,
  InstrumentInfo,
  Quote,
} from '#/market-data/market-data.types';

export interface MarketDataProvider {
  testConnection(): Promise<void>;
  listInstruments(search?: string): Promise<InstrumentInfo[]>;
  details?(symbol: string): Promise<InstrumentDetails>;
  candles(request: CandleRequest): AsyncGenerator<Candle[]>;
  quotes?(
    symbols: readonly string[],
    signal: AbortSignal,
  ): AsyncGenerator<Quote>;
  dispose(): Promise<void>;
}
