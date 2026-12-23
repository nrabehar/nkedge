import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, Logger } from '@nestjs/common';
import type { Subscription } from 'rxjs';

import { PrismaService } from '@core/database/prisma.service';
import type { Candle } from '#/market-data/market-data.types';
import {
  LIVE_RESOLUTIONS,
  SECOND_RESOLUTION,
  TICK_RESOLUTION,
} from '#/market-data/market-data.types';
import { liveResolutions } from '#/market-data/providers/provider-descriptor';
import { ProviderRegistry } from '#/market-data/providers/provider-registry.service';
import { QuoteStreamService } from '#/stream/quote-stream.service';
import type { LiveQuote } from '#/stream/stream.schemas';
import { upsertCandles } from './prisma-candle-sink';
import {
  EMPTY_TAPE,
  recordQuote,
  secondCandle,
  tickCandle,
  type TickTape,
} from './tick-tape';

const RECONCILE_MS = 15_000;
const FLUSH_MS = 1000;

interface Wanted {
  ticks: boolean;
  seconds: boolean;
}

interface Pending {
  ticks: Candle[];
  seconds: Map<number, Candle>;
}

const keyOf = (wanted: ReadonlyMap<string, Wanted>): string =>
  [...wanted]
    .map(([id, item]) => `${id}:${item.ticks}:${item.seconds}`)
    .toSorted()
    .join('|');

@Injectable()
export class TickRecorder {
  private readonly logger = new Logger(TickRecorder.name);
  private readonly tapes = new Map<string, TickTape>();
  private readonly pending = new Map<string, Pending>();
  private wanted = new Map<string, Wanted>();
  private flushing = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly stream: QuoteStreamService,
    private readonly registry: ProviderRegistry,
  ) {}

  async record(signal: AbortSignal): Promise<void> {
    let subscription: Subscription | undefined;
    let current = '';
    const timer = setInterval(() => this.scheduleFlush(), FLUSH_MS);
    try {
      while (!signal.aborted) {
        try {
          const next = await this.load();
          const key = keyOf(next);
          if (key !== current) {
            subscription?.unsubscribe();
            this.wanted = next;
            current = key;
            subscription =
              next.size === 0
                ? undefined
                : this.stream
                    .quotes([...next.keys()])
                    .subscribe((quote) => this.take(quote));
            this.logger.log(`recording ticks for ${next.size} instruments`);
          }
        } catch (error) {
          this.logger.error(`tick targets failed: ${String(error)}`);
        }
        await sleep(RECONCILE_MS, undefined, { signal }).catch(() => undefined);
      }
    } finally {
      subscription?.unsubscribe();
      clearInterval(timer);
      this.scheduleFlush();
      await this.flushing;
    }
  }

  private async load(): Promise<Map<string, Wanted>> {
    const rows = await this.prisma.collectionTarget.findMany({
      where: {
        enabled: true,
        resolution: { in: [...LIVE_RESOLUTIONS] },
        instrument: { source: { enabled: true } },
      },
      select: {
        instrumentId: true,
        resolution: true,
        instrument: { select: { source: { select: { provider: true } } } },
      },
    });
    const wanted = new Map<string, Wanted>();
    for (const row of rows) {
      const descriptor = this.registry.descriptor(
        row.instrument.source.provider,
      );
      if (!descriptor || !liveResolutions(descriptor).includes(row.resolution))
        continue;
      const item = wanted.get(row.instrumentId) ?? {
        ticks: false,
        seconds: false,
      };
      wanted.set(row.instrumentId, {
        ticks: item.ticks || row.resolution === TICK_RESOLUTION,
        seconds: item.seconds || row.resolution === SECOND_RESOLUTION,
      });
    }
    return wanted;
  }

  private take(quote: LiveQuote): void {
    const wanted = this.wanted.get(quote.instrument);
    if (!wanted) return;
    const step = recordQuote(
      this.tapes.get(quote.instrument) ?? EMPTY_TAPE,
      quote,
    );
    this.tapes.set(quote.instrument, step.tape);
    const pending = this.pending.get(quote.instrument) ?? {
      ticks: [],
      seconds: new Map<number, Candle>(),
    };
    if (wanted.ticks) pending.ticks.push(tickCandle(step.tick));
    if (wanted.seconds) {
      if (step.closed) {
        pending.seconds.set(step.closed.time, secondCandle(step.closed));
      }
      if (step.tape.second) {
        pending.seconds.set(
          step.tape.second.time,
          secondCandle(step.tape.second),
        );
      }
    }
    this.pending.set(quote.instrument, pending);
  }

  private scheduleFlush(): void {
    this.flushing = this.flushing
      .then(() => this.flush())
      .catch((error: unknown) => {
        this.logger.error(`tick flush failed: ${String(error)}`);
      });
  }

  private async flush(): Promise<void> {
    const batches = [...this.pending];
    this.pending.clear();
    for (const [instrumentId, pending] of batches) {
      await upsertCandles(
        this.prisma,
        { instrumentId, resolution: TICK_RESOLUTION },
        pending.ticks,
      );
      await upsertCandles(
        this.prisma,
        { instrumentId, resolution: SECOND_RESOLUTION },
        [...pending.seconds.values()],
      );
    }
  }
}
