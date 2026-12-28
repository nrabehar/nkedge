import { Module } from '@nestjs/common';

import { EconomyController } from './economy/economy.controller';
import { EconomyService } from './economy/economy.service';
import { ReleaseReader } from './economy/release-reader.service';
import { InsightStore } from './insight-store.service';
import { MarketBoardService } from './market-board.service';
import { ScannerController } from './scanner.controller';
import { ScannerSettingsService } from './settings/scanner-settings.service';
import { PriceReader } from './snapshot/price-reader.service';
import { ViewStore } from './views/view-store.service';

@Module({
  controllers: [ScannerController, EconomyController],
  providers: [
    EconomyService,
    InsightStore,
    MarketBoardService,
    PriceReader,
    ReleaseReader,
    ScannerSettingsService,
    ViewStore,
  ],
  exports: [MarketBoardService],
})
export class MarketScannerModule {}
