import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database/prisma.service';
import {
  SETTINGS_KEY,
  parseSettings,
  type AuthSettings,
  type AuthSettingsPatch,
} from './auth-settings';

const CACHE_MS = 5000;

@Injectable()
export class AuthSettingsService {
  private cached: { value: AuthSettings; at: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<AuthSettings> {
    if (this.cached && Date.now() - this.cached.at < CACHE_MS) {
      return this.cached.value;
    }
    const row = await this.prisma.authSetting.findUnique({
      where: { key: SETTINGS_KEY },
    });
    const value = parseSettings(row?.value);
    this.cached = { value, at: Date.now() };
    return value;
  }

  async update(
    patch: AuthSettingsPatch,
    actorId: string | null,
  ): Promise<AuthSettings> {
    const current = await this.get();
    const value = parseSettings({ ...current, ...patch });
    await this.prisma.authSetting.upsert({
      where: { key: SETTINGS_KEY },
      create: { key: SETTINGS_KEY, value, updatedById: actorId },
      update: { value, updatedById: actorId },
    });
    this.cached = { value, at: Date.now() };
    return value;
  }
}
