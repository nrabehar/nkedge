import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { LoggerModule } from '@core/logger';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { MacroBiasModule } from '#/macro-bias';
import { MacroRetentionModule } from '#/macro-retention';
import { MacroToneModule } from '#/macro-tone';
import { BiasWorker } from './bias-worker.service';

const LEADER_KEY = 'nkedge:bias:leader';

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
    RedisModule,
    MacroBiasModule,
    MacroToneModule,
    MacroRetentionModule,
  ],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.macro.lockTtlMs),
          new Logger(BiasWorker.name),
        ),
    },
    BiasWorker,
  ],
})
export class MacroBiasWorkerModule {}
