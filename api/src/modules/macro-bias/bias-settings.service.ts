import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { ToneService } from '#/macro-tone';
import {
  mergeBiasSettings,
  readBiasSettings,
  type BiasSettings,
  type BiasSettingsPatch,
} from './bias-settings';

const SETTINGS_ID = 1;

const wordsOf = ({ tone }: BiasSettings): string =>
  JSON.stringify([tone.hawkish, tone.dovish]);

@Injectable()
export class BiasSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tone: ToneService,
  ) {}

  async current(): Promise<BiasSettings> {
    const row = await this.prisma.biasSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readBiasSettings(row?.values);
  }

  async update(patch: BiasSettingsPatch): Promise<BiasSettings> {
    const current = await this.current();
    const merged = mergeBiasSettings(current, patch);
    if (typeof merged === 'string') throw badRequest(merged);
    await this.prisma.biasSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values: merged },
      update: { values: merged },
    });
    if (wordsOf(merged) !== wordsOf(current)) await this.tone.forgetLexicon();
    return merged;
  }
}
