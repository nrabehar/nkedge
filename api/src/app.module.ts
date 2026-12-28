import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Redis } from 'ioredis';

import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { AccessGuard, AuthCoreModule } from '@core/auth';
import { AuthzModule } from '@core/authz';
import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { HealthModule } from '@core/health';
import { LoggerModule } from '@core/logger';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { RedisThrottlerStorage } from '@core/throttler';
import { AccessModule } from '#/access';
import { AccountModule } from '#/account';
import { AdminModule } from '#/admin';
import { AlertsModule } from '#/alerts';
import { SignalsModule } from '#/signals';
import { AuthModule } from '#/auth';
import { ChartModule } from '#/chart';
import { FeedModule } from '#/feed';
import { FundamentalsModule } from '#/fundamentals';
import { JournalModule } from '#/journal';
import { LibraryModule } from '#/library';
import { AiAdminModule } from '#/ai-admin';
import { MarketAnalysisModule } from '#/market-analysis';
import { MarketScannerModule } from '#/market-scanner';
import { MacroModule } from '#/macro';
import { StreamModule } from '#/stream';
import { OperationsModule } from '#/operations';
import { NotificationsModule } from '#/notifications';
import { WorkspaceModule } from '#/workspace';
import { MarketDataModule } from '#/market-data';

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
    JournalModule,
    LibraryModule,
    MarketAnalysisModule,
    MarketScannerModule,
    MacroModule,
    AiAdminModule,
    AdminModule,
    SignalsModule,
    AuthModule,
    AccountModule,
    AccessModule,
    StreamModule,
    WorkspaceModule,
    OperationsModule,
    NotificationsModule,
    AlertsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
