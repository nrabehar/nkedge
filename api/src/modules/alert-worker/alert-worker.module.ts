import { Logger, Module, type DynamicModule } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { LoggerModule } from '@core/logger';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { AlertsCoreModule } from '#/alerts';
import { MacroBiasModule } from '#/macro-bias';
import { MarketScannerCoreModule } from '#/market-scanner';
import { NotificationsCoreModule } from '#/notifications';
import { QuoteStreamModule } from '#/stream';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import { AlertWorkerRole } from './alert-worker-role';
import { AlertWorker } from './alert-worker.service';
import { BiasWatch } from './bias-watch.service';
import { IndicatorRunner } from './indicator-runner.service';
import { IndicatorWatch } from './indicator-watch.service';
import { MoveWatch } from './move-watch.service';
import { PriceWatch } from './price-watch.service';
import { ReleaseWatch } from './release-watch.service';
import { ScanWatch } from './scan-watch.service';
import { SignalWatch } from './signal-watch.service';
import { SilenceWatch } from './silence-watch.service';
import { StoredPrices } from './stored-prices.service';

const LEADER_KEY = 'nkedge:alerts:leader';
const STANDBY_WAIT_MS = 45_000;

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
    RedisModule,
    AlertsCoreModule,
    MacroBiasModule,
    MarketScannerCoreModule,
    NotificationsCoreModule,
    QuoteStreamModule,
  ],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.collector.lockTtlMs),
          new Logger(AlertWorker.name),
        ),
    },
    AlertBook,
    AlertFirer,
    AlertWorker,
    BiasWatch,
    IndicatorRunner,
    IndicatorWatch,
    MoveWatch,
    PriceWatch,
    ReleaseWatch,
    ScanWatch,
    SignalWatch,
    SilenceWatch,
    StoredPrices,
  ],
})
export class AlertWorkerModule {
  static primary(): DynamicModule {
    return AlertWorkerModule.as(new AlertWorkerRole(0));
  }

  static standby(): DynamicModule {
    return AlertWorkerModule.as(new AlertWorkerRole(STANDBY_WAIT_MS));
  }

  private static as(role: AlertWorkerRole): DynamicModule {
    return {
      module: AlertWorkerModule,
      providers: [{ provide: AlertWorkerRole, useValue: role }],
    };
  }
}
