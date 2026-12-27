import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeAnalysisSettings,
  readAnalysisSettings,
  type AnalysisSettings,
  type AnalysisSettingsPatch,
} from './analysis-settings';

const SETTINGS_ID = 1;

@Injectable()
export class AnalysisSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<AnalysisSettings> {
    const row = await this.prisma.analysisSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readAnalysisSettings(row?.values);
  }

  async update(patch: AnalysisSettingsPatch): Promise<AnalysisSettings> {
    const values = mergeAnalysisSettings(await this.current(), patch);
    if (!values) throw badRequest('invalid_analysis_settings');
    await this.prisma.analysisSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values },
      update: { values },
    });
    return values;
  }
}
