import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { ChannelsService } from './channels.service';
import { NotificationSettingsService } from './notification-settings.service';
import { userIdOf } from './notification-owner';

const DAY_MS = 86_400_000;

@Injectable()
export class NotificationCleaner {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: NotificationSettingsService,
    private readonly channels: ChannelsService,
  ) {}

  async clean(now = new Date()): Promise<void> {
    const { keepNotificationsDays } = await this.settings.current();
    await this.prisma.notification.deleteMany({
      where: {
        createdAt: {
          lt: new Date(now.getTime() - keepNotificationsDays * DAY_MS),
        },
      },
    });
    for (const owner of await this.departed()) await this.forget(owner);
  }

  private async departed(): Promise<string[]> {
    const profiles = await this.prisma.notificationProfile.findMany({
      select: { owner: true },
    });
    const owners = profiles.flatMap(({ owner }) => {
      const id = userIdOf(owner);
      return id ? [{ owner, id }] : [];
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: owners.map((item) => item.id) } },
      select: { id: true },
    });
    const known = new Set(users.map((user) => user.id));
    return owners
      .filter((item) => !known.has(item.id))
      .map((item) => item.owner);
  }

  private async forget(owner: string): Promise<void> {
    for (const { id } of await this.channels.list(owner)) {
      await this.channels.discard(id);
    }
    await this.prisma.$transaction([
      this.prisma.alert.deleteMany({ where: { owner } }),
      this.prisma.notification.deleteMany({ where: { owner } }),
      this.prisma.notificationProfile.deleteMany({ where: { owner } }),
    ]);
  }
}
