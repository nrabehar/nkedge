import { setTimeout as sleep } from 'node:timers/promises';

import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Subscription } from 'rxjs';

import { Leadership } from '@core/leadership';
import { Dispatcher, NotificationCleaner } from '#/notifications';
import { QuoteStreamService } from '#/stream';
import { AlertBook } from './alert-book.service';
import { AlertWorkerRole } from './alert-worker-role';
import { BiasWatch } from './bias-watch.service';
import { IndicatorWatch } from './indicator-watch.service';
import { MoveWatch } from './move-watch.service';
import { PriceWatch } from './price-watch.service';
import { QuoteBook } from './quote-book';
import { ReleaseWatch } from './release-watch.service';
import { ScanWatch } from './scan-watch.service';
import { SignalWatch } from './signal-watch.service';
import { SilenceWatch } from './silence-watch.service';
import { StoredPrices } from './stored-prices.service';

const TICK_MS = 1000;
const CLEAN_MS = 3_600_000;
const PRICED = ['price', 'move', 'indicator'] as const;

@Injectable()
export class AlertWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(AlertWorker.name);
  private readonly shutdown = new AbortController();
  private readonly quotes = new QuoteBook();
  private loops: Promise<void>[] = [];
  private subscription?: Subscription;
  private following = '';
  private term?: AbortSignal;
  private cleanedAt = 0;

  constructor(
    private readonly role: AlertWorkerRole,
    private readonly leadership: Leadership,
    private readonly stream: QuoteStreamService,
    private readonly alerts: AlertBook,
    private readonly stored: StoredPrices,
    private readonly prices: PriceWatch,
    private readonly moves: MoveWatch,
    private readonly indicators: IndicatorWatch,
    private readonly signals: SignalWatch,
    private readonly releases: ReleaseWatch,
    private readonly bias: BiasWatch,
    private readonly silence: SilenceWatch,
    private readonly scans: ScanWatch,
    private readonly dispatcher: Dispatcher,
    private readonly cleaner: NotificationCleaner,
  ) {}

  onApplicationBootstrap(): void {
    this.loops = [
      this.every('alerts', () => this.watch()),
      this.every('indicator alerts', () => this.watchIndicators()),
      this.every('deliveries', () => this.deliver()),
    ];
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown.abort();
    await Promise.all(this.loops);
    this.follow([]);
    if (this.leads()) await this.alerts.checkpoint(Date.now(), true);
    await this.leadership.release();
  }

  private async every(name: string, work: () => Promise<void>): Promise<void> {
    const { signal } = this.shutdown;
    const pause = (time: number): Promise<void> =>
      sleep(time, undefined, { signal }).catch(() => undefined);
    await pause(this.role.waitMs);
    while (!signal.aborted) {
      const started = Date.now();
      try {
        await work();
      } catch (error) {
        this.logger.error(`${name} failed: ${String(error)}`);
      }
      await pause(Math.max(50, TICK_MS - (Date.now() - started)));
    }
  }

  private leads(): boolean {
    return this.term !== undefined && !this.term.aborted;
  }

  private async watch(): Promise<void> {
    const term = await this.leadership.claim();
    if (!term) {
      this.term = undefined;
      this.follow([]);
      return;
    }
    if (term !== this.term) await this.start(term);
    const now = Date.now();
    await this.alerts.refresh(now);
    await this.stored.refresh(now);
    this.follow(PRICED.flatMap((kind) => this.alerts.of(kind)));
    const steps: [string, () => Promise<void>][] = [
      ['price', () => this.prices.run(this.quotes, now)],
      ['move', () => this.moves.run(this.quotes, now)],
      ['signal', () => this.signals.run(now)],
      ['release', () => this.releases.run(now)],
      ['bias', () => this.bias.run(now)],
      ['silence', () => this.silence.run(now)],
      ['list', () => this.scans.run(now)],
    ];
    for (const [name, run] of steps) {
      try {
        await run();
      } catch (error) {
        this.logger.error(`${name} alerts failed: ${String(error)}`);
      }
    }
    await this.alerts.checkpoint(now);
    if (now - this.cleanedAt >= CLEAN_MS) {
      this.cleanedAt = now;
      await this.cleaner.clean();
    }
  }

  private async watchIndicators(): Promise<void> {
    if (this.leads()) await this.indicators.run(this.quotes, Date.now());
  }

  private async deliver(): Promise<void> {
    if (!this.leads()) return;
    let sent = 1;
    while (sent > 0 && !this.shutdown.signal.aborted) {
      sent = await this.dispatcher.dispatch();
    }
  }

  private async start(term: AbortSignal): Promise<void> {
    this.alerts.forget();
    this.quotes.forget();
    this.signals.forget();
    this.releases.forget();
    await this.dispatcher.recover();
    this.term = term;
    this.logger.log('watching alerts');
  }

  private follow(alerts: readonly { instrumentId: string | null }[]): void {
    const ids = [
      ...new Set(alerts.flatMap((alert) => alert.instrumentId ?? [])),
    ].toSorted();
    const key = ids.join('|');
    if (key === this.following) return;
    this.following = key;
    const previous = this.subscription;
    this.subscription =
      ids.length === 0
        ? undefined
        : this.stream
            .quotes(ids)
            .subscribe((quote) => this.quotes.add(quote.instrument, quote));
    previous?.unsubscribe();
  }
}
