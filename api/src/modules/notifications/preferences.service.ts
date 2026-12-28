import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import {
  readPreferences,
  withoutChannel,
  type Preferences,
  type PreferencesPatch,
} from './preferences';

@Injectable()
export class PreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async of(owner: string): Promise<Preferences> {
    const row = await this.prisma.notificationProfile.findUnique({
      where: { owner },
    });
    return readPreferences(row?.values);
  }

  async update(owner: string, patch: PreferencesPatch): Promise<Preferences> {
    return this.save(owner, { ...(await this.of(owner)), ...patch });
  }

  async forgetChannel(owner: string, channel: string): Promise<void> {
    await this.save(owner, withoutChannel(await this.of(owner), channel));
  }

  async claimSeed(owner: string): Promise<boolean> {
    await this.prisma.notificationProfile.createMany({
      data: { owner },
      skipDuplicates: true,
    });
    const claimed = await this.prisma.$executeRaw`
      UPDATE "notify"."profiles"
      SET "values" = "values" || '{"seeded": true}'::jsonb, "updated_at" = now()
      WHERE "owner" = ${owner}
        AND coalesce(("values"->>'seeded')::boolean, false) = false`;
    return claimed > 0;
  }

  private async save(owner: string, values: Preferences): Promise<Preferences> {
    await this.prisma.notificationProfile.upsert({
      where: { owner },
      create: { owner, values },
      update: { values },
    });
    return values;
  }
}
