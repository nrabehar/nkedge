import { Module } from '@nestjs/common';

import { AuthzModule } from '@core/authz';
import { DatabaseModule } from '@core/database';
import { ReleaseReader } from './economy/release-reader.service';
import { InsightStore } from './insight-store.service';
import { MarketBoardService } from './market-board.service';
import { ScannerSettingsService } from './settings/scanner-settings.service';
import { PriceReader } from './snapshot/price-reader.service';
import { ViewStore } from './views/view-store.service';

const SHARED = [
  InsightStore,
  MarketBoardService,
  PriceReader,
  ReleaseReader,
  ScannerSettingsService,
  ViewStore,
];

@Module({
  imports: [AuthzModule, DatabaseModule],
  providers: SHARED,
  exports: SHARED,
})
export class MarketScannerCoreModule {}
