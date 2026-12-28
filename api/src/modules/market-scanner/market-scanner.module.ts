import { Module } from '@nestjs/common';

import { MarketScannerCoreModule } from './market-scanner-core.module';
import { EconomyController } from './economy/economy.controller';
import { EconomyService } from './economy/economy.service';
import { ScannerController } from './scanner.controller';

@Module({
  controllers: [ScannerController, EconomyController],
  imports: [MarketScannerCoreModule],
  providers: [EconomyService],
})
export class MarketScannerModule {}
