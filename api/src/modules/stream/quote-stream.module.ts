import { Module } from '@nestjs/common';

import { DatabaseModule } from '@core/database';
import { VaultModule } from '@core/vault';
import { MarketDataModule } from '#/market-data';
import { QuoteStreamService } from './quote-stream.service';

@Module({
  imports: [DatabaseModule, VaultModule, MarketDataModule],
  providers: [QuoteStreamService],
  exports: [QuoteStreamService],
})
export class QuoteStreamModule {}
