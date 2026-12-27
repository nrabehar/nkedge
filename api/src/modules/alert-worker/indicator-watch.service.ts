import { Injectable, Logger } from '@nestjs/common';

import { stepMs } from '#/market-data';
import {
  NotificationSettingsService,
  Notifier,
  type NotificationSettings,
} from '#/notifications';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import { freshEvents, readIndicatorState } from './indicator-events';
import type { IndicatorAnswer } from './indicator-job';
import { IndicatorRunner } from './indicator-runner.service';
import { withLiveSpans } from './live-bars';
import type { QuoteBook } from './quote-book';
import { StoredPrices, type StoredBar } from './stored-prices.service';
import type { AlertFor } from './watched-alert';
import { chartLink, fillMessage, priceText, timeText } from './wording';

const EVERY_MS = 1000;
const CLOSE_GRACE_MS = 1500;
const MAX_FAILURES = 3;

type IndicatorAlert = AlertFor<'indicator'>;

interface Attempt {
  revision: number;
  at: number;
  closedTo: number;
  failures: number;
}

const mintickOf = (price: number): number => {
  const [, decimals = ''] = priceText(price).split('.');
  return 10 ** -Math.max(2, decimals.length);
};

@Injectable()
export class IndicatorWatch {
  private readonly logger = new Logger(IndicatorWatch.name);
  private readonly attempts = new Map<string, Attempt>();
  private ranAt = 0;

  constructor(
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
    private readonly stored: StoredPrices,
    private readonly runner: IndicatorRunner,
    private readonly settings: NotificationSettingsService,
    private readonly notifier: Notifier,
  ) {}

  async run(quotes: QuoteBook, now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    const alerts = this.alerts.of('indicator');
    if (alerts.length === 0) return;
    const settings = await this.settings.current();
    for (const alert of alerts) {
      const { instrumentId, resolution } = alert;
      if (!instrumentId || !resolution) continue;
      const step = stepMs(resolution);
      const closedTo = this.closedTo(alert, instrumentId, step, quotes, now);
      if (!this.due(alert, closedTo, settings, now)) continue;
      await this.check(alert, instrumentId, step, closedTo, quotes, settings);
    }
  }

  private closedTo(
    alert: IndicatorAlert,
    instrumentId: string,
    step: number,
    quotes: QuoteBook,
    now: number,
  ): number {
    const stored = this.stored.finestEnd(instrumentId, step) ?? 0;
    const end = Math.floor((now - CLOSE_GRACE_MS) / step) * step;
    const live = quotes.closeBefore(instrumentId, alert.condition.price, end);
    return live === undefined ? Math.floor(stored / step) * step : end;
  }

  private due(
    alert: IndicatorAlert,
    closedTo: number,
    settings: NotificationSettings,
    now: number,
  ): boolean {
    const attempt = this.attempts.get(alert.id);
    if (attempt?.revision !== alert.revision) return closedTo > 0;
    if (attempt.failures > 0 || alert.trigger !== 'perBarClose') {
      return now - attempt.at >= settings.scriptEverySeconds * 1000;
    }
    return closedTo > attempt.closedTo;
  }

  private async check(
    alert: IndicatorAlert,
    instrumentId: string,
    step: number,
    closedTo: number,
    quotes: QuoteBook,
    settings: NotificationSettings,
  ): Promise<void> {
    const now = Date.now();
    const known = this.attempts.get(alert.id);
    const attempt: Attempt = {
      revision: alert.revision,
      at: now,
      closedTo,
      failures: known?.revision === alert.revision ? known.failures : 0,
    };
    this.attempts.set(alert.id, attempt);
    const { price } = alert.condition;
    const all = withLiveSpans(
      await this.stored.bars(
        instrumentId,
        price,
        step,
        settings.scriptBars,
        now,
      ),
      quotes.recent(instrumentId, price, now - step * 3 - 7_200_000),
      this.stored.finestEnd(instrumentId, step) ?? 0,
      step,
    );
    const onlyClosed = alert.trigger === 'perBarClose';
    const bars = onlyClosed
      ? all.filter((bar) => bar.time + step <= closedTo)
      : all;
    if (bars.length < 2) return;
    let answer: IndicatorAnswer;
    try {
      answer = await this.ask(alert, bars, step, !onlyClosed, settings);
    } catch (error) {
      attempt.failures += 1;
      this.logger.warn(`alert ${alert.id}: ${String(error)}`);
      if (attempt.failures >= MAX_FAILURES) {
        await this.giveUp(
          alert,
          `It did not finish within ${settings.scriptTimeoutSeconds.toString()} seconds.`,
        );
      }
      return;
    }
    if (!answer.ok) {
      await this.giveUp(alert, answer.reason);
      return;
    }
    attempt.failures = 0;
    await this.tell(alert, answer, bars, closedTo, step);
  }

  private ask(
    alert: IndicatorAlert,
    bars: StoredBar[],
    step: number,
    live: boolean,
    settings: NotificationSettings,
  ): Promise<IndicatorAnswer> {
    const { script, libraries, source, title, params } = alert.condition;
    return this.runner.run(
      {
        script,
        libraries,
        source,
        title,
        params,
        bars,
        step,
        live,
        ticker: alert.symbol,
        mintick: mintickOf(bars.at(-1)?.close ?? 1),
      },
      settings.scriptTimeoutSeconds * 1000,
    );
  }

  private async tell(
    alert: IndicatorAlert,
    answer: Extract<IndicatorAnswer, { ok: true }>,
    bars: readonly StoredBar[],
    closedTo: number,
    step: number,
  ): Promise<void> {
    const closedBar = closedTo - step;
    const { fresh, state } = freshEvents(
      answer.events,
      bars.map((bar) => bar.time),
      closedBar,
      readIndicatorState(alert.state) ?? {
        seen: Math.max(closedBar, alert.since - step),
        told: [],
      },
    );
    if (fresh.length === 0) {
      this.alerts.keep(alert, state);
      return;
    }
    const events = alert.trigger === 'once' ? fresh.slice(0, 1) : fresh;
    const { condition, symbol, resolution } = alert;
    const last = events.at(-1);
    const texts = [...new Set(events.map((event) => event.text))]
      .filter(Boolean)
      .join('. ');
    const at = last?.at ?? closedBar;
    const values = {
      name: alert.name,
      symbol,
      interval: resolution ?? '',
      time: timeText(at),
      price: priceText(bars.at(-1)?.close ?? 0),
      text: texts,
    };
    await this.firer.fire(alert, {
      type: 'indicator',
      title: `${symbol} ${resolution ?? ''}: ${alert.name}`,
      body:
        fillMessage(alert.message, values) ||
        `${texts || condition.scriptName}. Price ${values.price}, bar of ${values.time}.`,
      link: chartLink(alert.instrumentId, resolution),
      key: `alert:${alert.id}:${alert.revision.toString()}:${at.toString()}:${texts.slice(0, 80)}`,
      state,
    });
  }

  private async giveUp(alert: IndicatorAlert, reason: string): Promise<void> {
    this.attempts.delete(alert.id);
    await this.alerts.stop(alert, 'script_error');
    await this.notifier.notify({
      owner: alert.owner,
      alertId: alert.id,
      type: 'system',
      title: `Alert stopped: ${alert.name}`,
      body: `Its script failed. ${reason} Fix the script, then switch the alert back on.`,
      link: '/notifications?tab=alerts',
      urgent: false,
      dedupeKey: `alert:${alert.id}:script:${alert.revision.toString()}`,
    });
  }
}
