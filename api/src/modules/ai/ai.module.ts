import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault';
import { AiPool } from './ai-pool.service';
import { AiProvidersService } from './ai-providers.service';
import { ProviderStatsService } from './provider-stats.service';
import { UsageMeter } from './usage-meter.service';

@Module({
  imports: [VaultModule],
  providers: [AiPool, AiProvidersService, ProviderStatsService, UsageMeter],
  exports: [AiPool, AiProvidersService],
})
export class AiModule {}
