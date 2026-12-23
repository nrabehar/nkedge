import { Module } from '@nestjs/common';

import { ConfigModule } from '$config/config.module';
import { DatabaseModule } from '@core/database/database.module';
import { LoggerModule } from '@core/logger/logger.module';
import { RedisModule } from '@core/redis/redis.module';
import { VaultModule } from '@core/vault/vault.module';
import { MarketDataModule } from '#/market-data/market-data.module';
import { QuoteStreamService } from '#/stream/quote-stream.service';
import { CandleSink, CollectionPlan, CoverageStore } from './collector.ports';
import { CollectorService } from './collector.service';
import { DatabaseCollectionPlan } from './database-collection-plan';
import { GapFiller } from './gap-filler.service';
import { LeaderLock } from './leader-lock';
import { PrismaCandleSink } from './prisma-candle-sink';
import { PrismaCoverageStore } from './prisma-coverage-store';
import { SeriesKeeper } from './series-keeper.service';
import { TickRecorder } from './tick-recorder.service';

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
    RedisModule,
    VaultModule,
    MarketDataModule,
  ],
  providers: [
    LeaderLock,
    GapFiller,
    SeriesKeeper,
    QuoteStreamService,
    TickRecorder,
    CollectorService,
    { provide: CollectionPlan, useClass: DatabaseCollectionPlan },
    { provide: CoverageStore, useClass: PrismaCoverageStore },
    { provide: CandleSink, useClass: PrismaCandleSink },
  ],
})
export class CollectorModule {}
