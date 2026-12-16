import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Observable, Subject, filter } from 'rxjs';
import { z } from 'zod';

import { PrismaService } from '@core/database/prisma.service';
import { VaultService } from '@core/vault/vault.service';
import { ProviderRegistry } from '#/market-data/providers/provider-registry.service';
import type { LiveQuote } from './stream.schemas';
import { RefCounter, instrumentFor, nextDelay, sameSet } from './stream.logic';

const RECONCILE_DELAY_MS = 300;
const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 30_000;
const configSchema = z.record(z.string(), z.string());

interface SourceRow {
  id: string;
  name: string;
  provider: string;
  config: unknown;
}

interface Feed {
  source: SourceRow;
  symbols: ReadonlyMap<string, string>;
  controller: AbortController;
}

@Injectable()
export class QuoteStreamService implements OnApplicationShutdown {
  private readonly logger = new Logger(QuoteStreamService.name);
  private readonly wanted = new RefCounter();
  private readonly feeds = new Map<string, Feed>();
  private readonly output = new Subject<LiveQuote>();
  private timer: NodeJS.Timeout | undefined;
  private reconciling = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly registry: ProviderRegistry,
  ) {}

  quotes(instruments: readonly string[]): Observable<LiveQuote> {
    const ids = new Set(instruments);
    return new Observable<LiveQuote>((subscriber) => {
      if (this.wanted.retain(instruments)) this.scheduleReconcile();
      const inner = this.output
        .pipe(filter((quote) => ids.has(quote.instrument)))
        .subscribe(subscriber);
      return () => {
        inner.unsubscribe();
        if (this.wanted.release(instruments)) this.scheduleReconcile();
      };
    });
  }

  onApplicationShutdown(): void {
    clearTimeout(this.timer);
    for (const feed of this.feeds.values()) feed.controller.abort();
    this.feeds.clear();
    this.output.complete();
  }

  private scheduleReconcile(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.reconciling = this.reconciling
        .then(() => this.reconcile())
        .catch((error: unknown) => {
          this.logger.error(`reconcile failed: ${String(error)}`);
        });
    }, RECONCILE_DELAY_MS);
  }

  private async reconcile(): Promise<void> {
    const rows = await this.prisma.instrument.findMany({
      where: { id: { in: this.wanted.keys() }, source: { enabled: true } },
      select: {
        id: true,
        symbol: true,
        source: {
          select: { id: true, name: true, provider: true, config: true },
        },
      },
    });
    const bySource = new Map<
      string,
      { source: SourceRow; symbols: Map<string, string> }
    >();
    for (const row of rows) {
      const group = bySource.get(row.source.id) ?? {
        source: row.source,
        symbols: new Map<string, string>(),
      };
      group.symbols.set(row.symbol, row.id);
      bySource.set(row.source.id, group);
    }
    for (const [id, feed] of this.feeds) {
      const next = bySource.get(id);
      const unchanged =
        next &&
        sameSet(new Set(feed.symbols.keys()), new Set(next.symbols.keys()));
      if (unchanged) continue;
      feed.controller.abort();
      this.feeds.delete(id);
    }
    for (const [id, group] of bySource) {
      if (this.feeds.has(id)) continue;
      const feed: Feed = {
        source: group.source,
        symbols: group.symbols,
        controller: new AbortController(),
      };
      this.feeds.set(id, feed);
      void this.run(feed);
    }
  }

  private async run(feed: Feed): Promise<void> {
    const { signal } = feed.controller;
    const { source } = feed;
    let delay = FIRST_RETRY_MS;
    while (!signal.aborted) {
      const provider = await this.open(source);
      try {
        if (!provider?.quotes) {
          this.logger.warn(`${source.name}: no live quotes`);
          return;
        }
        for await (const quote of provider.quotes(
          [...feed.symbols.keys()],
          signal,
        )) {
          delay = FIRST_RETRY_MS;
          const instrument = instrumentFor(feed.symbols, quote.symbol);
          if (instrument === undefined) continue;
          this.output.next({
            instrument,
            time: quote.time.getTime(),
            bid: quote.bid,
            ask: quote.ask,
          });
        }
      } catch (error) {
        if (!signal.aborted) {
          this.logger.warn(`${source.name}: ${String(error)}`);
        }
      } finally {
        await provider?.dispose();
      }
      if (signal.aborted) return;
      await sleep(delay, undefined, { signal }).catch(() => undefined);
      delay = nextDelay(delay, MAX_RETRY_MS);
    }
  }

  private async open(source: SourceRow) {
    try {
      const resolved = configSchema.parse(
        await this.vault.resolve(source.config),
      );
      return this.registry.create(source.provider, resolved);
    } catch (error) {
      this.logger.error(`${source.name}: ${String(error)}`);
      return undefined;
    }
  }
}
