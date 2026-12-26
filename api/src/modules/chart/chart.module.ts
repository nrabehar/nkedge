import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault';
import { MarketDataModule } from '#/market-data';
import { ChartController } from './chart.controller';
import { ChartService } from './chart.service';

@Module({
  imports: [VaultModule, MarketDataModule],
  controllers: [ChartController],
  providers: [ChartService],
})
export class ChartModule {}
