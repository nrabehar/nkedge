import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault';
import { MarketDataModule } from '#/market-data';
import { BarStreamService } from './bar-stream.service';
import { QuoteStreamService } from './quote-stream.service';
import { StreamController } from './stream.controller';

@Module({
  imports: [VaultModule, MarketDataModule],
  controllers: [StreamController],
  providers: [QuoteStreamService, BarStreamService],
})
export class StreamModule {}
