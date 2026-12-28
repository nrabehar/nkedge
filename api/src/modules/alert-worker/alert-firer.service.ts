import { Injectable, Logger } from '@nestjs/common';

import { AlertAccess } from '#/alerts';
import {
  NotificationSettingsService,
  Notifier,
  type NotificationType,
} from '#/notifications';
import { PrismaService } from '@core/database';
import type { Prisma } from '$prisma/client';
import { AlertBook } from './alert-book.service';
import type { WatchedAlert } from './watched-alert';

const ACCESS_LIFE_MS = 60_000;
const REPEATING: ReadonlySet<string> = new Set([
  'price',
  'move',
  'indicator',
  'scan',
]);

export interface Firing {
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  key: string;
  state: object;
  silent?: boolean;
}

class Superseded extends Error {}

@Injectable()
export class AlertFirer {
  private readonly logger = new Logger(AlertFirer.name);
  private readonly access = new Map<string, { until: number; ok: boolean }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly rights: AlertAccess,
    private readonly notifier: Notifier,
    private readonly settings: NotificationSettingsService,
    private readonly book: AlertBook,
  ) {}

  async fire(
    alert: WatchedAlert,
    firing: Firing,
    instrumentId = alert.instrumentId,
  ): Promise<boolean> {
    const now = Date.now();
    this.book.keep(alert, firing.state);
    if (alert.lastFiredAt && now - alert.lastFiredAt < alert.cooldownMs) {
      return false;
    }
    if (!(await this.allowed(alert, instrumentId, now))) return false;
    const once = alert.trigger === 'once';
    const id = await this.record(alert, firing, once, now);
    if (id === undefined) return false;
    alert.lastFiredAt = now;
    this.book.settled(alert, !once);
    await this.notifier.announce(alert.owner, id);
    await this.notifier.changed(alert.owner);
    if (!once && REPEATING.has(alert.condition.kind)) {
      await this.pauseIfNoisy(alert, now);
    }
    return true;
  }

  private async record(
    alert: WatchedAlert,
    firing: Firing,
    once: boolean,
    now: number,
  ): Promise<string | undefined> {
    const { type, title, body, link, key } = firing;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const id = await this.notifier.write(tx, {
          owner: alert.owner,
          alertId: alert.id,
          type,
          title,
          body,
          link,
          urgent: alert.urgent,
          dedupeKey: key,
        });
        if (id === undefined) return undefined;
        const { count } = await tx.alert.updateMany({
          where: { id: alert.id, revision: alert.revision, enabled: true },
          data: {
            state: alert.state as Prisma.InputJsonObject,
            firedCount: { increment: 1 },
            lastFiredAt: new Date(now),
            ...(once ? { enabled: false, stopReason: 'done' } : {}),
          },
        });
        if (count === 0) throw new Superseded();
        return id;
      });
    } catch (error) {
      if (error instanceof Superseded) return undefined;
      throw error;
    }
  }

  private async pauseIfNoisy(alert: WatchedAlert, now: number): Promise<void> {
    const { pauseAfterFires, pauseWindowMinutes } =
      await this.settings.current();
    const recent = await this.prisma.notification.count({
      where: {
        alertId: alert.id,
        createdAt: { gt: new Date(now - pauseWindowMinutes * 60_000) },
      },
    });
    if (recent < pauseAfterFires) return;
    this.logger.warn(`alert ${alert.id} paused: fired too often`);
    await this.book.stop(alert, 'too_often');
    await this.notifier.notify({
      owner: alert.owner,
      alertId: alert.id,
      type: 'system',
      title: `Alert paused: ${alert.name}`,
      body: `It rang ${recent} times in ${pauseWindowMinutes} minutes. Change its level or its frequency, then switch it back on.`,
      link: '/notifications?tab=alerts',
      urgent: false,
      dedupeKey: `alert:${alert.id}:paused:${alert.revision}`,
    });
  }

  private async allowed(
    alert: WatchedAlert,
    instrumentId: string | null,
    now: number,
  ): Promise<boolean> {
    const { kind } = alert.condition;
    const key = `${alert.owner}|${kind}|${instrumentId ?? ''}`;
    const known = this.access.get(key);
    if (known && known.until > now) return known.ok;
    const ok = await this.rights.ownerAllows(alert.owner, kind, instrumentId);
    this.access.set(key, { until: now + ACCESS_LIFE_MS, ok });
    if (!ok && instrumentId === alert.instrumentId) {
      await this.book.stop(alert, 'no_access');
    }
    return ok;
  }
}
