import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { MacroBiasModule } from '#/macro-bias';
import { AnalysisSettingsService } from './analysis-settings.service';
import { BarReader } from './bar-reader.service';
import { EdgeSearchService } from './edge-search.service';
import { EdgeSearchWorker } from './edge-search.worker';

const LEADER_KEY = 'nkedge:edge-search:leader';

@Module({
  imports: [ConfigModule, DatabaseModule, RedisModule, MacroBiasModule],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.signals.lockTtlMs),
          new Logger(EdgeSearchWorker.name),
        ),
    },
    AnalysisSettingsService,
    BarReader,
    EdgeSearchService,
    EdgeSearchWorker,
  ],
})
export class MarketAnalysisWorkerModule {}
