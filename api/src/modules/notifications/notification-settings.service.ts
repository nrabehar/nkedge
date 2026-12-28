import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import {
  readNotificationSettings,
  type NotificationSettings,
  type NotificationSettingsPatch,
} from './notification-settings';

const SETTINGS_ID = 1;

@Injectable()
export class NotificationSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<NotificationSettings> {
    const row = await this.prisma.notificationSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readNotificationSettings(row?.values);
  }

  async update(
    patch: NotificationSettingsPatch,
  ): Promise<NotificationSettings> {
    const values = { ...(await this.current()), ...patch };
    await this.prisma.notificationSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values },
      update: { values },
    });
    return values;
  }
}
