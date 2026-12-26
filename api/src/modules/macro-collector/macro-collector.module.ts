import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { LoggerModule } from '@core/logger';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { VaultModule } from '@core/vault';
import { MacroDataModule } from '#/macro-data';
import { CalendarSync } from './calendar-sync.service';
import { ConnectorPool } from './connector-pool.service';
import { DocumentsSync } from './documents-sync.service';
import { MacroCollectorService } from './macro-collector.service';
import { MacroPublisher } from './macro-publisher.service';
import { SeriesSync } from './series-sync.service';
import { SourceRunner } from './source-runner.service';

const LEADER_KEY = 'nkedge:macro:leader';

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
    RedisModule,
    VaultModule,
    MacroDataModule,
  ],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.macro.lockTtlMs),
          new Logger(MacroCollectorService.name),
        ),
    },
    MacroPublisher,
    ConnectorPool,
    CalendarSync,
    SeriesSync,
    DocumentsSync,
    SourceRunner,
    MacroCollectorService,
  ],
})
export class MacroCollectorModule {}
