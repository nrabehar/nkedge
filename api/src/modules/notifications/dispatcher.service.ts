import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

import { groupBy } from '@common/collections/group-by';
import { PrismaService } from '@core/database';
import { ConfigService } from '$config/config.service';
import { Prisma, type NotificationChannel } from '$prisma/client';
import { ChannelsService } from './channels.service';
import { toDeliveryError, type DeliveryError } from './delivery-error';
import { retryDelayMs } from './delivery-plan';
import { summaryOf } from './delivery-summary';
import type { OutgoingMessage } from './message';
import { Notifier } from './notifier.service';
import { NotificationPublisher } from './notification-publisher.service';
import type { NotificationSettings } from './notification-settings';
import { NotificationSettingsService } from './notification-settings.service';
import { CHANNEL_KINDS, NOTIFICATION_TYPES } from './notification-types';
import { TransportService } from './transport.service';

const BATCH = 40;
const PARALLEL_CHANNELS = 4;
const LEASE_MARGIN_MS = 30_000;

const INCLUDE = { notification: true, channel: true } as const;

type ClaimedDelivery = Prisma.DeliveryGetPayload<{ include: typeof INCLUDE }>;

@Injectable()
export class Dispatcher {
  private readonly logger = new Logger(Dispatcher.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly settings: NotificationSettingsService,
    private readonly channels: ChannelsService,
    private readonly transport: TransportService,
    private readonly notifier: Notifier,
    private readonly publisher: NotificationPublisher,
  ) {}

  async dispatch(now = new Date()): Promise<number> {
    const settings = await this.settings.current();
    const claimed = await this.claim(settings, now);
    const byChannel = groupBy(claimed, (item) => item.channelId);
    const queue = [...byChannel.values()];
    const worker = async (): Promise<void> => {
      for (let batch = queue.shift(); batch; batch = queue.shift()) {
        await this.sendBatch(batch, settings, now);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_CHANNELS }, worker));
    return claimed.length;
  }

  async recover(): Promise<void> {
    await this.prisma.delivery.updateMany({
      where: { status: 'sending' },
      data: { status: 'pending', nextAt: new Date() },
    });
  }

  private async claim(
    settings: NotificationSettings,
    now: Date,
  ): Promise<ClaimedDelivery[]> {
    const lease = new Date(
      now.getTime() +
        settings.sendTimeoutSeconds * 1000 * BATCH +
        LEASE_MARGIN_MS,
    );
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "notify"."deliveries" SET "status" = 'sending', "next_at" = ${lease}
      WHERE "id" IN (
        SELECT "id" FROM "notify"."deliveries"
        WHERE "status" IN ('pending', 'sending') AND "next_at" <= ${now}
        ORDER BY "next_at" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"`;
    if (rows.length === 0) return [];
    return this.prisma.delivery.findMany({
      where: { id: { in: rows.map((row) => row.id) } },
      include: INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  private async sendBatch(
    batch: ClaimedDelivery[],
    settings: NotificationSettings,
    now: Date,
  ): Promise<void> {
    const channel = batch[0]?.channel;
    if (!channel) return;
    if (!channel.enabled) {
      await this.close(batch, 'skipped', 'channel_off');
      return;
    }
    const held = batch.filter((item) => item.held);
    if (held.length > 0) await this.send(channel, held, settings, now);
    for (const item of batch.filter((one) => !one.held)) {
      const age = now.getTime() - item.notification.createdAt.getTime();
      if (age > settings.tooLateMinutes * 60_000) {
        await this.close([item], 'failed', 'too_late');
        continue;
      }
      await this.send(channel, [item], settings, now);
    }
  }

  private async send(
    channel: NotificationChannel,
    items: ClaimedDelivery[],
    settings: NotificationSettings,
    now: Date,
  ): Promise<void> {
    const ids = items.map((item) => item.id);
    try {
      await this.transport.send(
        z.enum(CHANNEL_KINDS).parse(channel.kind),
        await this.channels.destination(channel),
        this.messageOf(items),
      );
    } catch (error) {
      await this.failed(channel, items, toDeliveryError(error), settings, now);
      return;
    }
    await this.prisma.$transaction([
      this.prisma.delivery.updateMany({
        where: { id: { in: ids } },
        data: {
          status: 'sent',
          reason: null,
          sentAt: new Date(),
          attempts: { increment: 1 },
        },
      }),
      this.prisma.notificationChannel.updateMany({
        where: { id: channel.id },
        data: { failures: 0, lastError: null, lastOkAt: new Date() },
      }),
    ]);
  }

  private messageOf(items: ClaimedDelivery[]): OutgoingMessage {
    const origin = this.config.auth.publicOrigin;
    const [first] = items;
    if (!first || items.length > 1) {
      return summaryOf(
        items.map((item) => item.notification),
        `${origin}/notifications`,
      );
    }
    const { notification } = first;
    return {
      id: notification.id,
      type: z.enum(NOTIFICATION_TYPES).catch('system').parse(notification.type),
      title: notification.title,
      body: notification.body,
      link: `${origin}${notification.link ?? '/notifications'}`,
      urgent: notification.urgent,
      at: notification.createdAt,
    };
  }

  private async failed(
    channel: NotificationChannel,
    items: ClaimedDelivery[],
    error: DeliveryError,
    settings: NotificationSettings,
    now: Date,
  ): Promise<void> {
    this.logger.warn(`${channel.kind} ${channel.id}: ${error.reason}`);
    if (channel.kind === 'push' && error.reason === 'gone') {
      await this.channels.discard(channel.id);
      await this.publisher.publish({ owner: channel.owner, kind: 'channels' });
      return;
    }
    for (const item of items) {
      const attempts = item.attempts + 1;
      const again = error.temporary && attempts < settings.sendAttempts;
      const wait = retryDelayMs(attempts, settings, error.retryAfterMs);
      await this.prisma.delivery.updateMany({
        where: { id: item.id },
        data: {
          status: again ? 'pending' : 'failed',
          attempts,
          reason: error.reason,
          nextAt: again ? new Date(now.getTime() + wait) : now,
        },
      });
    }
    await this.countFailure(channel, error, settings);
  }

  private async countFailure(
    channel: NotificationChannel,
    error: DeliveryError,
    settings: NotificationSettings,
  ): Promise<void> {
    const [row] = await this.prisma.notificationChannel.updateManyAndReturn({
      where: { id: channel.id },
      data: { failures: { increment: 1 }, lastError: error.reason },
    });
    const broken =
      error.reason === 'gone' ||
      (row?.failures ?? 0) >= settings.pauseChannelAfterFailures;
    if (row?.enabled && broken) {
      await this.prisma.notificationChannel.updateMany({
        where: { id: channel.id },
        data: { enabled: false },
      });
      await this.notifier.notify({
        owner: channel.owner,
        type: 'system',
        title: `${channel.name} no longer receives your notifications`,
        body: 'Sending failed too many times, so it was switched off. Send a test to check it and switch it back on.',
        link: '/notifications?tab=settings',
        urgent: false,
        dedupeKey: `channel:${channel.id}:${row.updatedAt.toISOString()}`,
      });
    }
    await this.publisher.publish({ owner: channel.owner, kind: 'channels' });
  }

  private async close(
    items: ClaimedDelivery[],
    status: 'failed' | 'skipped',
    reason: string,
  ): Promise<void> {
    await this.prisma.delivery.updateMany({
      where: { id: { in: items.map((item) => item.id) } },
      data: { status, reason },
    });
  }
}
