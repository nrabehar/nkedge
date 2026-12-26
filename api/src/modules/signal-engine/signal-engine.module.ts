import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { LoggerModule } from '@core/logger';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { MacroBiasModule } from '#/macro-bias';
import { MarketHistory } from './market-history.service';
import { ModelCatalog } from './model-catalog.service';
import { SignalEngineService } from './signal-engine.service';
import { SignalSettingsService } from './signal-settings.service';
import { SignalStore } from './signal-store.service';
import { TrackEvaluator } from './track-evaluator.service';
import { TrackPlanner } from './track-planner.service';

const LEADER_KEY = 'nkedge:signals:leader';

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
    RedisModule,
    MacroBiasModule,
  ],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.signals.lockTtlMs),
          new Logger(SignalEngineService.name),
        ),
    },
    MarketHistory,
    ModelCatalog,
    SignalSettingsService,
    SignalStore,
    TrackPlanner,
    TrackEvaluator,
    SignalEngineService,
  ],
})
export class SignalEngineModule {}
