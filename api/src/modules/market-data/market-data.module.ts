import { Module } from '@nestjs/common';

import { ProviderRegistry } from './providers/provider-registry.service';

@Module({
  providers: [ProviderRegistry],
  exports: [ProviderRegistry],
})
export class MarketDataModule {}
