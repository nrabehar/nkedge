import type { MarketDataProvider } from '#/market-data/providers/market-data-provider';
import type { Candle, Resolution } from '#/market-data/market-data.types';
import type { Interval } from './intervals';

export interface CollectionTask {
  key: string;
  instrumentId: string;
  provider: MarketDataProvider;
  symbol: string;
  resolution: Resolution;
  since: Date;
  allHistory: boolean;
}

export abstract class CollectionPlan {
  abstract tasks(): Promise<CollectionTask[]>;
}

export abstract class CoverageStore {
  abstract covered(task: CollectionTask): Promise<Interval[]>;
  abstract markCovered(task: CollectionTask, interval: Interval): Promise<void>;
  abstract firstCandle(task: CollectionTask): Promise<number | undefined>;
}

export abstract class CandleSink {
  abstract write(task: CollectionTask, candles: Candle[]): Promise<void>;
}
