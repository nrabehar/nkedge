import { Injectable } from '@nestjs/common';

import { groupBy } from '@common/collections/group-by';
import { PrismaService } from '@core/database';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import type { AlertFor } from './watched-alert';
import { fillMessage, joined, lengthText, timeText } from './wording';

const EVERY_MS = 10_000;
const MINUTE_MS = 60_000;
const SHOWN = 6;

interface Release {
  at: number;
  subject: string;
  title: string;
  importance: number;
}

@Injectable()
export class ReleaseWatch {
  private ranAt = 0;
  private readonly told = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
  ) {}

  async run(now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    const alerts = this.alerts.of('release');
    if (alerts.length === 0) return;
    const releases = await this.coming(
      now,
      Math.max(...alerts.map((alert) => alert.condition.minutes)),
      Math.min(...alerts.map((alert) => alert.condition.minImportance)),
    );
    for (const alert of alerts) await this.check(alert, releases, now);
    for (const [key, at] of this.told) {
      if (at < now) this.told.delete(key);
    }
  }

  forget(): void {
    this.told.clear();
  }

  private async coming(
    now: number,
    minutes: number,
    minImportance: number,
  ): Promise<Release[]> {
    const rows = await this.prisma.macroEvent.findMany({
      where: {
        scheduledAt: {
          gt: new Date(now),
          lte: new Date(now + minutes * MINUTE_MS),
        },
        importance: { gte: minImportance },
        source: { enabled: true },
      },
      orderBy: [{ scheduledAt: 'asc' }, { importance: 'desc' }],
      select: {
        scheduledAt: true,
        subject: true,
        title: true,
        importance: true,
      },
    });
    return rows.map(({ scheduledAt, ...row }) => ({
      ...row,
      at: scheduledAt.getTime(),
    }));
  }

  private async check(
    alert: AlertFor<'release'>,
    releases: readonly Release[],
    now: number,
  ): Promise<void> {
    const { minutes, minImportance, subjects } = alert.condition;
    const wanted = releases.filter(
      (item) =>
        item.at - now <= minutes * MINUTE_MS &&
        item.importance >= minImportance &&
        (subjects.length === 0 || subjects.includes(item.subject)),
    );
    for (const [at, group] of groupBy(wanted, (item) => item.at)) {
      const key = `release:${alert.id}:${alert.revision.toString()}:${at.toString()}`;
      if (this.told.has(key)) continue;
      this.told.set(key, at);
      const left = Math.max(1, Math.round((at - now) / MINUTE_MS));
      const who = [...new Set(group.map((item) => item.subject))];
      const what = [
        ...new Set(group.map((item) => `${item.subject} ${item.title}`)),
      ];
      const text = `${joined(what, SHOWN)}. Prices can move fast at ${timeText(at)}.`;
      await this.firer.fire(alert, {
        type: 'release',
        title: `${joined(who, 3)}: important release in ${lengthText(left)}`,
        body:
          fillMessage(alert.message, {
            name: alert.name,
            symbol: who.join(', '),
            time: timeText(at),
            text: joined(what, SHOWN),
          }) || text,
        link: '/economy',
        key,
        state: {},
      });
    }
  }
}
