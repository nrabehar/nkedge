import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Redis } from 'ioredis';

import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { AccessGuard } from '@core/auth/access.guard';
import { AuthCoreModule } from '@core/auth/auth-core.module';
import { AuthzModule } from '@core/authz/authz.module';
import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database/database.module';
import { HealthModule } from '@core/health/health.module';
import { LoggerModule } from '@core/logger/logger.module';
import { REDIS_CLIENT } from '@core/redis/redis.constants';
import { RedisModule } from '@core/redis/redis.module';
import { RedisThrottlerStorage } from '@core/throttler/redis-throttler.storage';
import { AccessModule } from '#/access/access.module';
import { AccountModule } from '#/account/account.module';
import { AdminModule } from '#/admin/admin.module';
import { AuthModule } from '#/auth/auth.module';
import { ChartModule } from '#/chart/chart.module';
import { FeedModule } from '#/feed/feed.module';
import { FundamentalsModule } from '#/fundamentals/fundamentals.module';
import { LibraryModule } from '#/library/library.module';
import { StreamModule } from '#/stream/stream.module';
import { MarketDataModule } from '#/market-data/market-data.module';

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
    RedisModule,
    ThrottlerModule.forRootAsync({
      inject: [ConfigService, REDIS_CLIENT],
      useFactory: (config: ConfigService, redis: Redis) => ({
        throttlers: [
          {
            ttl: config.throttle.ttlMs,
            limit: config.throttle.limit,
          },
        ],
        storage: new RedisThrottlerStorage(redis),
      }),
    }),
    AuthzModule,
    AuthCoreModule,
    HealthModule,
    MarketDataModule,
    ChartModule,
    FeedModule,
    FundamentalsModule,
    LibraryModule,
    AdminModule,
    AuthModule,
    AccountModule,
    AccessModule,
    StreamModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
