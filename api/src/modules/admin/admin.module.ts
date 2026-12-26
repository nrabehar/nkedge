import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault';
import { MarketDataModule } from '#/market-data';
import { AdminController } from './admin.controller';
import { AdminVisibility } from './admin-visibility.service';
import { CollectionService } from './collection.service';
import { InstrumentsService } from './instruments.service';
import { SecretsService } from './secrets.service';
import { SourceConnections } from './source-connections.service';
import { SourcesService } from './sources.service';

@Module({
  imports: [VaultModule, MarketDataModule],
  controllers: [AdminController],
  providers: [
    AdminVisibility,
    SourceConnections,
    SourcesService,
    InstrumentsService,
    SecretsService,
    CollectionService,
  ],
})
export class AdminModule {}
