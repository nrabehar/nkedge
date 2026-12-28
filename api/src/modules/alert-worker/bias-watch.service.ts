import { Injectable } from '@nestjs/common';

import { groupBy } from '@common/collections/group-by';
import { BiasReader } from '#/macro-bias';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import { nextBiasSide, readBiasSide } from './bias-side';
import type { AlertFor } from './watched-alert';
import { chartLink, fillMessage, timeText } from './wording';

const EVERY_MS = 30_000;

@Injectable()
export class BiasWatch {
  private ranAt = 0;

  constructor(
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
    private readonly bias: BiasReader,
  ) {}

  async run(now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    const groups = groupBy(this.alerts.of('bias'), (alert) => alert.symbol);
    for (const [symbol, alerts] of groups) {
      const reading = await this.bias.instrument(symbol);
      if (!reading?.computedAt) continue;
      for (const alert of alerts) {
        await this.check(alert, reading.score, reading.computedAt, now);
      }
    }
  }

  private async check(
    alert: AlertFor<'bias'>,
    score: number,
    computedAt: string,
    now: number,
  ): Promise<void> {
    const { condition, symbol } = alert;
    const before = readBiasSide(alert.state);
    const side = nextBiasSide(score, condition.strength, before);
    if (side === before) return;
    const wanted = condition.turns === 'either' || condition.turns === side;
    if (before === undefined || side === 'none' || !wanted) {
      this.alerts.keep(alert, { side });
      return;
    }
    const reading = `${score > 0 ? '+' : ''}${score.toFixed(2)}`;
    const text = `The fundamental reading is now ${reading}, on a scale from -1 to +1. This is context, not a trade signal.`;
    await this.firer.fire(alert, {
      type: 'bias',
      title: `${symbol} fundamentals turned ${side}`,
      body:
        fillMessage(alert.message, {
          name: alert.name,
          symbol,
          level: condition.strength.toString(),
          time: timeText(now),
          text: reading,
        }) || text,
      link: chartLink(alert.instrumentId, alert.resolution),
      key: `bias:${alert.id}:${alert.revision.toString()}:${computedAt}`,
      state: { side },
    });
  }
}
