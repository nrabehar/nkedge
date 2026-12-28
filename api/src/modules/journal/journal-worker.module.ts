import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { JournalFollower } from './journal-follower.service';
import { JournalSettingsService } from './journal-settings.service';
import { MarketPrices } from './market-prices.service';
import { TradeBook } from './trade-book.service';

const LEADER_KEY = 'nkedge:journal:leader';

@Module({
  imports: [ConfigModule, DatabaseModule, RedisModule],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.signals.lockTtlMs),
          new Logger(JournalFollower.name),
        ),
    },
    JournalFollower,
    JournalSettingsService,
    MarketPrices,
    TradeBook,
  ],
})
export class JournalWorkerModule {}
