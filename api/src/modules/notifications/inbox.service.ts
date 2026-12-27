import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import type { Notification } from '$prisma/client';
import type { InboxQuery, ReadRequest } from './notification.schemas';
import { NotificationPublisher } from './notification-publisher.service';
import {
  CHANNEL_KINDS,
  DELIVERY_STATUSES,
  NOTIFICATION_TYPES,
} from './notification-types';
import type {
  DeliveryView,
  NotificationPage,
  NotificationView,
} from './notification.types';

const typeSchema = z.enum(NOTIFICATION_TYPES).catch('system');

const viewOf = (row: Notification): NotificationView => ({
  id: row.id,
  type: typeSchema.parse(row.type),
  title: row.title,
  body: row.body,
  link: row.link,
  urgent: row.urgent,
  alertId: row.alertId,
  createdAt: row.createdAt.toISOString(),
  readAt: row.readAt?.toISOString() ?? null,
});

@Injectable()
export class InboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publisher: NotificationPublisher,
  ) {}

  async page(owner: string, query: InboxQuery): Promise<NotificationPage> {
    const [rows, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: {
          owner,
          type: query.type,
          alertId: query.alert,
          readAt: query.unread ? null : undefined,
          createdAt: { lt: query.before, gte: query.since },
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit + 1,
      }),
      this.unread(owner),
    ]);
    const items = rows.slice(0, query.limit).map(viewOf);
    return {
      items,
      unread,
      next:
        rows.length > query.limit ? (items.at(-1)?.createdAt ?? null) : null,
    };
  }

  unread(owner: string): Promise<number> {
    return this.prisma.notification.count({ where: { owner, readAt: null } });
  }

  async one(owner: string, id: string): Promise<NotificationView | undefined> {
    const row = await this.prisma.notification.findFirst({
      where: { id, owner },
    });
    return row ? viewOf(row) : undefined;
  }

  async mark(owner: string, request: ReadRequest): Promise<void> {
    await this.prisma.notification.updateMany({
      where: {
        owner,
        id: request.ids ? { in: request.ids } : undefined,
        createdAt: request.until ? { lte: request.until } : undefined,
        readAt: request.read ? null : { not: null },
      },
      data: { readAt: request.read ? new Date() : null },
    });
    await this.changed(owner);
  }

  async remove(owner: string, id: string): Promise<void> {
    const { count } = await this.prisma.notification.deleteMany({
      where: { id, owner },
    });
    if (count === 0) throw notFound('notification_not_found');
    await this.changed(owner);
  }

  async clearRead(owner: string): Promise<void> {
    await this.prisma.notification.deleteMany({
      where: { owner, readAt: { not: null } },
    });
    await this.changed(owner);
  }

  async deliveries(
    owner: string,
    filter: { notificationId?: string; limit: number },
  ): Promise<DeliveryView[]> {
    const rows = await this.prisma.delivery.findMany({
      where: {
        notificationId: filter.notificationId,
        notification: { owner },
      },
      include: {
        notification: { select: { title: true } },
        channel: { select: { name: true, kind: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: filter.limit,
    });
    return rows.map((row) => ({
      id: row.id,
      notificationId: row.notificationId,
      title: row.notification.title,
      channelId: row.channelId,
      channel: row.channel.name,
      kind: z.enum(CHANNEL_KINDS).parse(row.channel.kind),
      status: z.enum(DELIVERY_STATUSES).parse(row.status),
      held: row.held,
      attempts: row.attempts,
      nextAt: row.nextAt.toISOString(),
      reason: row.reason,
      sentAt: row.sentAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  private changed(owner: string): Promise<void> {
    return this.publisher.publish({ owner, kind: 'inbox' });
  }
}
