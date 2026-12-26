import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault';
import { DocumentStore } from './document-store.service';
import { EventStore } from './event-store.service';
import { MacroSettingsService } from './macro-settings.service';
import { ObservationStore } from './observation-store.service';
import { SourceCatalog } from './source-catalog.service';
import { SourceStateStore } from './source-state-store.service';

const SERVICES = [
  DocumentStore,
  EventStore,
  MacroSettingsService,
  ObservationStore,
  SourceCatalog,
  SourceStateStore,
];

@Module({
  imports: [VaultModule],
  providers: SERVICES,
  exports: SERVICES,
})
export class MacroDataModule {}
