import { Injectable, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';

import { PrismaService } from '@core/database/prisma.service';
import { formingCandle } from '#/chart/forming-candle';
import { toChartCandle } from '#/chart/price-side';
import { SECOND_RESOLUTION } from '#/market-data/market-data.types';
import { QuoteStreamService } from './quote-stream.service';
import { SharedBars, type BarRequest } from './shared-bars';
import { bucketOf, type LiveBar } from './bar-logic';

const SECOND_MS = 1000;
const MINUTE_MS = 60_000;

const seedResolution = (stepMs: number): string | undefined =>
  stepMs > MINUTE_MS
    ? 'M1'
    : stepMs > SECOND_MS
      ? SECOND_RESOLUTION
      : undefined;

@Injectable()
export class BarStreamService {
  private readonly shared: SharedBars;

  constructor(
    private readonly prisma: PrismaService,
    quotes: QuoteStreamService,
  ) {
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

  private async seed(request: BarRequest): Promise<LiveBar | undefined> {
    const resolution = seedResolution(request.stepMs);
    if (resolution === undefined) return undefined;
    const bucket = bucketOf(Date.now(), request);
    const rows = await this.prisma.candle.findMany({
      where: {
        instrumentId: request.instrument,
        resolution,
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
