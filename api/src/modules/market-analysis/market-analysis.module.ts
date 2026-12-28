import { Module } from '@nestjs/common';

import { MacroBiasModule } from '#/macro-bias';
import { AnalysisSettingsService } from './analysis-settings.service';
import { BarReader } from './bar-reader.service';
import { EdgeSearchService } from './edge-search.service';
import { MarketAnalysisController } from './market-analysis.controller';
import { MarketAnalysisService } from './market-analysis.service';
import { ProofService } from './proof.service';

@Module({
  imports: [MacroBiasModule],
  controllers: [MarketAnalysisController],
  providers: [
    AnalysisSettingsService,
    BarReader,
    EdgeSearchService,
    MarketAnalysisService,
    ProofService,
  ],
  exports: [MarketAnalysisService],
})
export class MarketAnalysisModule {}
