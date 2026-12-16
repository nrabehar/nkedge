import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault/vault.module';
import { MarketDataModule } from '#/market-data/market-data.module';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';

@Module({
  imports: [VaultModule, MarketDataModule],
  controllers: [AdminController],
  providers: [AdminService, AdminGuard],
})
export class AdminModule {}
