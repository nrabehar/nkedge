import { Injectable, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';

import { PrismaService } from '@core/database/prisma.service';
import { formingCandle } from '#/chart/forming-candle';
import { toChartCandle } from '#/chart/price-side';
import { QuoteStreamService } from './quote-stream.service';
import { SharedBars, type BarRequest } from './shared-bars';
import {
  SharedTickBars,
  type TickBarRequest,
  type TickEvent,
} from './tick-bars';
import { bucketOf, type LiveBar } from './bar-logic';

const MINUTE_MS = 60_000;

@Injectable()
export class BarStreamService {
  private readonly shared: SharedBars;
  private readonly sharedTicks: SharedTickBars;

  constructor(
    private readonly prisma: PrismaService,
    quotes: QuoteStreamService,
  ) {
    this.sharedTicks = new SharedTickBars((instrument) =>
      quotes.quotes([instrument]),
    );
    const logger = new Logger(BarStreamService.name);
    this.shared = new SharedBars(
      (instrument) => quotes.quotes([instrument]),
      (request) => this.seed(request),
      (message) => logger.warn(message),
    );
  }

  bars(request: BarRequest): Observable<LiveBar> {
    return this.shared.bars(request);
  }

  ticks(request: TickBarRequest): Observable<TickEvent> {
    return this.sharedTicks.events(request);
  }

  private async seed(request: BarRequest): Promise<LiveBar | undefined> {
    if (request.stepMs <= MINUTE_MS) return undefined;
    const bucket = bucketOf(Date.now(), request);
    const rows = await this.prisma.candle.findMany({
      where: {
        instrumentId: request.instrument,
        resolution: 'M1',
        time: { gte: new Date(bucket) },
      },
      orderBy: { time: 'asc' },
    });
    return formingCandle(
      rows.map((row) => toChartCandle(row, request.side)),
      bucket,
    );
  }
}
