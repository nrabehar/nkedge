import { Injectable } from '@nestjs/common';

import { readMoveState, watchMove, type PriceSpan } from '#/alerts';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import type { QuoteBook } from './quote-book';
import { StoredPrices } from './stored-prices.service';
import type { AlertFor } from './watched-alert';
import {
  chartLink,
  fillMessage,
  lengthText,
  percentText,
  priceText,
  timeText,
} from './wording';

const MINUTE_MS = 60_000;
const HISTORY_LIFE_MS = 60_000;
const EVERY_MS = 2000;
const FRESH_MS = 120_000;

interface History {
  until: number;
  spans: PriceSpan[];
}

@Injectable()
export class MoveWatch {
  private readonly histories = new Map<string, History>();
  private ranAt = 0;

  constructor(
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
    private readonly stored: StoredPrices,
  ) {}

  async run(quotes: QuoteBook, now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    for (const [key, history] of this.histories) {
      if (history.until <= now) this.histories.delete(key);
    }
    for (const alert of this.alerts.of('move')) {
      await this.check(alert, quotes, now);
    }
  }

  private async check(
    alert: AlertFor<'move'>,
    quotes: QuoteBook,
    now: number,
  ): Promise<void> {
    const { instrumentId, condition, symbol } = alert;
    if (!instrumentId) return;
    const from = now - condition.minutes * MINUTE_MS;
    const { price } = condition;
    const spans = [
      ...(await this.history(alert, instrumentId, from, now)),
      ...quotes.recent(instrumentId, price, from),
    ].filter((span) => span.from >= from);
    const last =
      quotes.last(instrumentId, price) ??
      spans
        .map((span) => ({ at: span.to, price: span.close }))
        .toSorted((a, b) => b.at - a.at)[0];
    if (!last || now - last.at > FRESH_MS || last.at < alert.since) return;
    const before = readMoveState(alert.state);
    const { fire, state } = watchMove(
      condition,
      {
        high: Math.max(last.price, ...spans.map((span) => span.high)),
        low: Math.min(last.price, ...spans.map((span) => span.low)),
        last: last.price,
        at: last.at,
      },
      before,
    );
    if (!fire) {
      if (state.inside !== before.inside) this.alerts.keep(alert, state);
      return;
    }
    const verb = fire.direction === 'up' ? 'rose' : 'fell';
    const what = `${verb} ${percentText(fire.percent)} in ${lengthText(condition.minutes)}`;
    const values = {
      name: alert.name,
      symbol,
      interval: alert.resolution ?? '',
      time: timeText(last.at),
      price: priceText(last.price),
      level: percentText(condition.percent),
      text: what,
    };
    await this.firer.fire(alert, {
      type: 'price',
      title: `${symbol} ${what}`,
      body:
        fillMessage(alert.message, values) ||
        `Price ${values.price} at ${values.time}. Alert: ${alert.name}.`,
      link: chartLink(instrumentId, alert.resolution),
      key: `alert:${alert.id}:${alert.revision.toString()}:${last.at.toString()}`,
      state,
    });
  }

  private async history(
    alert: AlertFor<'move'>,
    instrumentId: string,
    from: number,
    now: number,
  ): Promise<PriceSpan[]> {
    const { price, minutes } = alert.condition;
    const key = `${instrumentId}|${price}|${minutes.toString()}`;
    const known = this.histories.get(key);
    if (known) return known.spans;
    const spans = await this.stored.spans(instrumentId, price, from, now);
    this.histories.set(key, { until: now + HISTORY_LIFE_MS, spans });
    return spans;
  }
}
