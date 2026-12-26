import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeMacroSettings,
  readMacroSettings,
  type MacroSettings,
  type MacroSettingsPatch,
} from './macro-settings';

const SETTINGS_ID = 1;

@Injectable()
export class MacroSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<MacroSettings> {
    const row = await this.prisma.macroSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readMacroSettings(row?.values);
  }

  async exists(): Promise<boolean> {
    const row = await this.prisma.macroSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: { id: true },
    });
    return row !== null;
  }

  async update(patch: MacroSettingsPatch): Promise<MacroSettings> {
    const merged = mergeMacroSettings(await this.current(), patch);
    if (typeof merged === 'string') throw badRequest(merged);
    await this.save(merged);
    return merged;
  }

  async save(settings: MacroSettings): Promise<void> {
    await this.prisma.macroSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values: settings },
      update: { values: settings },
    });
  }
}
