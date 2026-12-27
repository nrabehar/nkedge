import { Module } from '@nestjs/common';

import { MacroToneModule } from '#/macro-tone';
import { BiasDatasetService } from './bias-dataset.service';
import { BiasEngine } from './bias-engine.service';
import { BiasPricesService } from './bias-prices.service';
import { BiasReader } from './bias-reader.service';
import { BiasSettingsService } from './bias-settings.service';
import { BiasStore } from './bias-store.service';
import { PairFactors } from './pair-factors.service';

@Module({
  imports: [MacroToneModule],
  providers: [
    BiasDatasetService,
    BiasEngine,
    BiasPricesService,
    BiasReader,
    BiasSettingsService,
    BiasStore,
    PairFactors,
  ],
  exports: [
    BiasEngine,
    BiasReader,
    BiasSettingsService,
    BiasStore,
    PairFactors,
  ],
})
export class MacroBiasModule {}
