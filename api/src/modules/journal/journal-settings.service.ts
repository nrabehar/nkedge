import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import type { Owner } from '@core/principal';
import {
  mergeJournalSettings,
  readJournalSettings,
  type JournalSettings,
  type JournalSettingsPatch,
} from './journal-settings';

@Injectable()
export class JournalSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(owner: string): Promise<JournalSettings> {
    const row = await this.prisma.journalSettings.findUnique({
      where: { owner },
    });
    return readJournalSettings(row?.values);
  }

  async update(
    { owner, userId }: Owner,
    patch: JournalSettingsPatch,
  ): Promise<JournalSettings> {
    const values = mergeJournalSettings(await this.current(owner), patch);
    if (typeof values === 'string') throw badRequest(values);
    await this.prisma.journalSettings.upsert({
      where: { owner },
      create: { owner, userId, values },
      update: { values },
    });
    return values;
  }
}
