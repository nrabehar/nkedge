import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigModule } from '$config/config.module';
import { ConfigService } from '$config/config.service';
import { AuthzModule } from '@core/authz';
import { DatabaseModule } from '@core/database';
import { LeaderLock, Leadership } from '@core/leadership';
import { REDIS_CLIENT, RedisModule } from '@core/redis';
import { MacroBiasModule } from '#/macro-bias';
import { MarketAnalysisModule } from '#/market-analysis';
import { ReactionBuilder } from './economy/reaction-builder.service';
import { ReleaseReader } from './economy/release-reader.service';
import { InsightStore } from './insight-store.service';
import { ProfileBuilder } from './profile/profile-builder.service';
import { ScannerWorker } from './scanner.worker';
import { ScannerSettingsService } from './settings/scanner-settings.service';
import { PriceReader } from './snapshot/price-reader.service';
import { SnapshotBuilder } from './snapshot/snapshot-builder.service';

const LEADER_KEY = 'nkedge:market-scanner:leader';

@Module({
  imports: [
    AuthzModule,
    ConfigModule,
    DatabaseModule,
    MacroBiasModule,
    MarketAnalysisModule,
    RedisModule,
  ],
  providers: [
    {
      provide: Leadership,
      inject: [REDIS_CLIENT, ConfigService],
      useFactory: (redis: Redis, config: ConfigService): Leadership =>
        new Leadership(
          new LeaderLock(redis, LEADER_KEY, config.signals.lockTtlMs),
          new Logger(ScannerWorker.name),
        ),
    },
    InsightStore,
    PriceReader,
    ProfileBuilder,
    ReactionBuilder,
    ReleaseReader,
    ScannerSettingsService,
    ScannerWorker,
    SnapshotBuilder,
  ],
})
export class MarketScannerWorkerModule {}
