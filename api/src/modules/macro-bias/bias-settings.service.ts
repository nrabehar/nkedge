import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeBiasSettings,
  readBiasSettings,
  type BiasSettings,
  type BiasSettingsPatch,
} from './bias-settings';

const SETTINGS_ID = 1;

@Injectable()
export class BiasSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<BiasSettings> {
    const row = await this.prisma.biasSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readBiasSettings(row?.values);
  }

  async update(patch: BiasSettingsPatch): Promise<BiasSettings> {
    const merged = mergeBiasSettings(await this.current(), patch);
    if (typeof merged === 'string') throw badRequest(merged);
    await this.prisma.biasSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values: merged },
      update: { values: merged },
    });
    return merged;
  }
}
