import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';
import type { Prisma } from '$prisma/client';
import { planDeliveries } from './delivery-plan';
import { NotificationPublisher } from './notification-publisher.service';
import type { NotificationType } from './notification-types';
import { readPreferences } from './preferences';

export interface NewNotification {
  owner: string;
  alertId?: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  urgent: boolean;
  dedupeKey: string;
}

@Injectable()
export class Notifier {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publisher: NotificationPublisher,
  ) {}

  async notify(draft: NewNotification): Promise<string | undefined> {
    const id = await this.prisma.$transaction((tx) => this.write(tx, draft));
    if (id) await this.announce(draft.owner, id);
    return id;
  }

  async write(
    tx: Prisma.TransactionClient,
    draft: NewNotification,
    now = new Date(),
  ): Promise<string | undefined> {
    const [row] = await tx.notification.createManyAndReturn({
      data: [{ ...draft, createdAt: now }],
      skipDuplicates: true,
      select: { id: true },
    });
    if (!row) return undefined;
    const [profile, channels] = await Promise.all([
      tx.notificationProfile.findUnique({ where: { owner: draft.owner } }),
      tx.notificationChannel.findMany({
        where: { owner: draft.owner, enabled: true },
        select: { id: true },
      }),
    ]);
    const deliveries = planDeliveries(
      draft,
      channels.map((channel) => channel.id),
      readPreferences(profile?.values),
      now,
    );
    await tx.delivery.createMany({
      data: deliveries.map((item) => ({ ...item, notificationId: row.id })),
    });
    return row.id;
  }

  announce(owner: string, id: string): Promise<void> {
    return this.publisher.publish({ owner, kind: 'notification', id });
  }

  changed(owner: string): Promise<void> {
    return this.publisher.publish({ owner, kind: 'alerts' });
  }
}
