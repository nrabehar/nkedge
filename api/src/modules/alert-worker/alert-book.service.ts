import { Injectable, Logger } from '@nestjs/common';

import type { AlertKind, StopReason } from '#/alerts';
import { Notifier } from '#/notifications';
import { PrismaService } from '@core/database';
import type { Prisma } from '$prisma/client';
import {
  isKind,
  toWatched,
  type AlertFor,
  type WatchedAlert,
} from './watched-alert';

const RELOAD_MS = 3000;
const CHECKPOINT_MS = 15_000;

@Injectable()
export class AlertBook {
  private readonly logger = new Logger(AlertBook.name);
  private alerts = new Map<string, WatchedAlert>();
  private readonly dirty = new Set<string>();
  private loadedAt = 0;
  private savedAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: Notifier,
  ) {}

  forget(): void {
    this.alerts.clear();
    this.dirty.clear();
    this.loadedAt = 0;
  }

  async refresh(now: number): Promise<void> {
    if (now - this.loadedAt < RELOAD_MS) return;
    this.loadedAt = now;
    const rows = await this.prisma.alert.findMany({
      where: { enabled: true },
      include: { instrument: { select: { symbol: true } } },
    });
    const next = new Map<string, WatchedAlert>();
    for (const row of rows) {
      const known = this.alerts.get(row.id);
      const alert = known?.revision === row.revision ? known : toWatched(row);
      if (alert) next.set(alert.id, alert);
      else this.logger.warn(`alert ${row.id} is unreadable`);
    }
    this.alerts = next;
    for (const alert of next.values()) {
      if (alert.expiresAt !== null && alert.expiresAt <= now) {
        await this.stop(alert, 'expired');
      }
    }
  }

  of<Kind extends AlertKind>(kind: Kind): AlertFor<Kind>[] {
    return [...this.alerts.values()].filter((alert) => isKind(alert, kind));
  }

  keep(alert: WatchedAlert, state: object): void {
    alert.state = { ...state, since: alert.since };
    if (this.alerts.has(alert.id)) this.dirty.add(alert.id);
  }

  settled(alert: WatchedAlert, live: boolean): void {
    this.dirty.delete(alert.id);
    if (!live) this.alerts.delete(alert.id);
  }

  async stop(alert: WatchedAlert, reason: StopReason): Promise<void> {
    const { count } = await this.prisma.alert.updateMany({
      where: { id: alert.id, revision: alert.revision, enabled: true },
      data: { enabled: false, stopReason: reason },
    });
    this.settled(alert, false);
    if (count > 0) await this.notifier.changed(alert.owner);
  }

  async checkpoint(now: number, force = false): Promise<void> {
    if (!force && now - this.savedAt < CHECKPOINT_MS) return;
    this.savedAt = now;
    const ids = [...this.dirty];
    this.dirty.clear();
    for (const id of ids) {
      const alert = this.alerts.get(id);
      if (!alert) continue;
      await this.prisma.alert.updateMany({
        where: { id, revision: alert.revision },
        data: { state: alert.state as Prisma.InputJsonObject },
      });
    }
  }
}
