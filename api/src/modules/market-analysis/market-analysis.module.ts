import { Module } from '@nestjs/common';

import { MacroBiasModule } from '#/macro-bias';
import { AnalysisSettingsService } from './analysis-settings.service';
import { BarReader } from './bar-reader.service';
import { MarketAnalysisController } from './market-analysis.controller';
import { MarketAnalysisService } from './market-analysis.service';
import { ProofService } from './proof.service';

@Module({
  imports: [MacroBiasModule],
  controllers: [MarketAnalysisController],
  providers: [
    AnalysisSettingsService,
    BarReader,
    MarketAnalysisService,
    ProofService,
  ],
})
export class MarketAnalysisModule {}
