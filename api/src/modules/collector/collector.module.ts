import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LoggerModule } from '@core/logger';
import { LeaderLock, Leadership } from '@core/leadership';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { VaultModule } from '@core/vault';
import { MarketDataModule } from '#/market-data';
import { QuoteStreamService } from '#/stream';
import { CandleSink, CollectionPlan, CoverageStore } from './collector.ports';
import { CollectorService } from './collector.service';
import { DatabaseCollectionPlan } from './database-collection-plan';
import { GapFiller } from './gap-filler.service';
import { PrismaCandleSink } from './prisma-candle-sink';
import { PrismaCoverageStore } from './prisma-coverage-store';
import { SeriesKeeper } from './series-keeper.service';
import { TickRecorder } from './tick-recorder.service';

const LEADER_KEY = 'nkedge:collector:leader';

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
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.collector.lockTtlMs),
          new Logger(CollectorService.name),
        ),
    },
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
