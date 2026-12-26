import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeSignalSettings,
  readSignalSettings,
  type SignalSettings,
  type SignalSettingsPatch,
} from './signal-settings';

const SETTINGS_ID = 1;

@Injectable()
export class SignalSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<SignalSettings> {
    const row = await this.prisma.signalSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readSignalSettings(row?.values);
  }

  async update(patch: SignalSettingsPatch): Promise<SignalSettings> {
    const merged = mergeSignalSettings(await this.current(), patch);
    if (typeof merged === 'string') throw badRequest(merged);
    await this.prisma.signalSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values: merged },
      update: { values: merged },
    });
    return merged;
  }
}
