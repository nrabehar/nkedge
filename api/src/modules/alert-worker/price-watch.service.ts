import { Injectable } from '@nestjs/common';

import { groupBy } from '@common/collections/group-by';
import {
  readPriceState,
  unseenFrom,
  watchCloses,
  watchPrice,
  type BarClose,
  type PriceSpan,
  type PriceState,
  type PriceVerdict,
} from '#/alerts';
import { stepMs } from '#/market-data';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import type { QuoteBook } from './quote-book';
import { StoredPrices } from './stored-prices.service';
import type { AlertFor } from './watched-alert';
import {
  chartLink,
  fillMessage,
  levelText,
  priceText,
  timeText,
} from './wording';

const DEFAULT_STEP_MS = 60_000;
const STORED_EVERY_MS = 10_000;
const QUIET_MS = 15_000;
const LONGEST_LOOK_BACK_MS = 7 * 86_400_000;
const CLOSE_GRACE_MS = 1500;

type PriceAlert = AlertFor<'price'>;

const stepOf = (alert: PriceAlert): number =>
  alert.resolution ? stepMs(alert.resolution) : DEFAULT_STEP_MS;

@Injectable()
export class PriceWatch {
  private storedAt = 0;

  constructor(
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
    private readonly stored: StoredPrices,
  ) {}

  async run(quotes: QuoteBook, now: number): Promise<void> {
    const alerts = this.alerts.of('price');
    const fresh = quotes.drain();
    const readStored = now - this.storedAt >= STORED_EVERY_MS;
    if (readStored) this.storedAt = now;
    const groups = groupBy(
      alerts,
      (alert) => `${alert.instrumentId ?? ''}|${alert.condition.price}`,
    );
    for (const group of groups.values()) {
      const [first] = group;
      if (!first?.instrumentId) continue;
      const live = fresh.get(first.instrumentId)?.[first.condition.price];
      const touching = group.filter((alert) => alert.trigger !== 'perBarClose');
      const spans = readStored
        ? await this.missed(first.instrumentId, touching, now)
        : [];
      if (live) spans.push(live);
      for (const alert of touching) {
        if (spans.length > 0) await this.touch(alert, spans);
      }
      for (const alert of group) {
        if (alert.trigger === 'perBarClose') {
          await this.close(alert, quotes, readStored, now);
        }
      }
    }
  }

  private async missed(
    instrumentId: string,
    alerts: readonly PriceAlert[],
    now: number,
  ): Promise<PriceSpan[]> {
    const from = alerts
      .map((alert) => readPriceState(alert.state, alert.since))
      .filter((state) => state.gap !== null || now - state.seenTo > QUIET_MS)
      .map(unseenFrom);
    if (from.length === 0) return [];
    const [condition] = alerts;
    return condition
      ? this.stored.spans(
          instrumentId,
          condition.condition.price,
          Math.max(Math.min(...from), now - LONGEST_LOOK_BACK_MS),
          now,
        )
      : [];
  }

  private async touch(
    alert: PriceAlert,
    spans: readonly PriceSpan[],
  ): Promise<void> {
    const state = readPriceState(alert.state, alert.since);
    await this.settle(
      alert,
      state,
      watchPrice(alert.condition, alert.trigger, stepOf(alert), spans, state),
    );
  }

  private async close(
    alert: PriceAlert,
    quotes: QuoteBook,
    readStored: boolean,
    now: number,
  ): Promise<void> {
    const { instrumentId, condition } = alert;
    if (!instrumentId) return;
    const step = stepOf(alert);
    const state = readPriceState(alert.state, alert.since);
    const closes: BarClose[] = [];
    const end = Math.floor((now - CLOSE_GRACE_MS) / step) * step;
    if (readStored && now - state.seenTo > step + QUIET_MS) {
      closes.push(
        ...(await this.stored.closes(
          instrumentId,
          condition.price,
          step,
          Math.max(state.seenTo - step, now - LONGEST_LOOK_BACK_MS),
        )),
      );
    }
    const live = quotes.closeBefore(instrumentId, condition.price, end);
    if (live !== undefined && !closes.some((bar) => bar.end === end)) {
      closes.push({ barTime: end - step, end, close: live });
    }
    if (closes.length === 0) return;
    await this.settle(alert, state, watchCloses(condition, closes, state));
  }

  private async settle(
    alert: PriceAlert,
    before: PriceState,
    { fire, state }: PriceVerdict,
  ): Promise<void> {
    if (!fire) {
      if (state !== before) this.alerts.keep(alert, state);
      return;
    }
    const { condition, symbol, resolution } = alert;
    const what = levelText(condition, fire.direction);
    const values = {
      name: alert.name,
      symbol,
      interval: resolution ?? '',
      time: timeText(fire.at),
      level: priceText(condition.level),
      price: priceText(fire.price),
      text: what,
    };
    await this.firer.fire(alert, {
      type: 'price',
      title: `${symbol} ${what}`,
      body:
        fillMessage(alert.message, values) ||
        `Price ${values.price} at ${values.time}. Alert: ${alert.name}.`,
      link: chartLink(alert.instrumentId, resolution),
      key: `alert:${alert.id}:${alert.revision.toString()}:${fire.at.toString()}`,
      state,
    });
  }
}
