import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '@core/database';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import { StoredPrices } from './stored-prices.service';
import type { AlertFor } from './watched-alert';
import { fillMessage, joined, lengthText, timeText } from './wording';

const EVERY_MS = 10_000;
const MINUTE_MS = 60_000;
const SHOWN = 6;

const stateSchema = z.object({ silent: z.array(z.string()) });

const silentIn = (state: unknown): string[] => {
  const parsed = stateSchema.safeParse(state);
  return parsed.success ? parsed.data.silent : [];
};

@Injectable()
export class SilenceWatch {
  private ranAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
    private readonly stored: StoredPrices,
  ) {}

  async run(now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    for (const alert of this.alerts.of('silence')) await this.check(alert, now);
  }

  private async check(alert: AlertFor<'silence'>, now: number): Promise<void> {
    const limit = alert.condition.minutes * MINUTE_MS;
    const ids = alert.instrumentId
      ? [alert.instrumentId]
      : [...this.stored.watched().keys()];
    const before = silentIn(alert.state);
    const silent = ids.filter((id) => {
      const to = this.stored.collectedTo(id);
      return to !== undefined && now - Math.max(to, alert.since) > limit;
    });
    const started = silent.filter((id) => !before.includes(id));
    const back = before.filter(
      (id) => !silent.includes(id) && this.stored.watched().has(id),
    );
    if (started.length === 0 && back.length === 0) return;
    const fired =
      started.length > 0
        ? await this.tell(alert, started, silent, now, false)
        : await this.tell(alert, back, silent, now, true);
    if (!fired) this.alerts.keep(alert, { silent });
  }

  private async tell(
    alert: AlertFor<'silence'>,
    ids: readonly string[],
    silent: readonly string[],
    now: number,
    back: boolean,
  ): Promise<boolean> {
    const rows = await this.prisma.instrument.findMany({
      where: { id: { in: [...ids] } },
      select: { symbol: true },
      orderBy: { symbol: 'asc' },
    });
    const names = rows.map((row) => row.symbol);
    const list = joined(names, SHOWN);
    const one = names.length === 1;
    const what = one ? list : `${names.length.toString()} markets`;
    const text = back
      ? `Prices arrive again for ${list}. Missed prices are being collected.`
      : `No price data for more than ${lengthText(alert.condition.minutes)}: ${list}. Price alerts and signals wait until it is back.`;
    return this.firer.fire(alert, {
      type: 'data',
      title: back ? `Prices are back: ${what}` : `Prices stopped: ${what}`,
      body:
        fillMessage(back ? '' : alert.message, {
          name: alert.name,
          symbol: list,
          time: timeText(now),
          text,
        }) || text,
      link: '/markets',
      key: `silence:${alert.id}:${alert.revision.toString()}:${now.toString()}`,
      state: { silent },
    });
  }
}
