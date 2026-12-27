import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';

import { Allow, CurrentPrincipal, fromParam, Platform } from '@core/auth';
import type { Principal } from '@core/principal';
import type { AnalysisView } from './analysis.types';
import {
  analysisSettingsPatchSchema,
  type AnalysisSettings,
  type AnalysisSettingsPatch,
} from './analysis-settings';
import { AnalysisSettingsService } from './analysis-settings.service';
import { MarketAnalysisService } from './market-analysis.service';

const idSchema = z.uuid();

@ApiTags('analysis')
@Controller('analysis')
export class MarketAnalysisController {
  constructor(
    private readonly analysis: MarketAnalysisService,
    private readonly settings: AnalysisSettingsService,
  ) {}

  @Platform('manage_signals')
  @Get('settings')
  current(): Promise<AnalysisSettings> {
    return this.settings.current();
  }

  @Platform('manage_signals')
  @Patch('settings')
  update(
    @Body({ schema: analysisSettingsPatchSchema }) body: AnalysisSettingsPatch,
  ): Promise<AnalysisSettings> {
    return this.settings.update(body);
  }

  @Allow(['instrument', 'view', fromParam('id')])
  @Get('instruments/:id')
  async instrument(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<{ analysis: AnalysisView | null }> {
    return { analysis: await this.analysis.analyse(id, principal) };
  }
}
