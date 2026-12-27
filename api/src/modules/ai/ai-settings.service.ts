import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeAiSettings,
  readAiSettings,
  type AiSettings,
  type AiSettingsPatch,
} from './ai-settings';

const SETTINGS_ID = 1;

@Injectable()
export class AiSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<AiSettings> {
    const row = await this.prisma.aiSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readAiSettings(row?.values);
  }

  async update(patch: AiSettingsPatch): Promise<AiSettings> {
    const values = mergeAiSettings(await this.current(), patch);
    if (!values) throw badRequest('invalid_ai_settings');
    await this.prisma.aiSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values },
      update: { values },
    });
    return values;
  }
}
