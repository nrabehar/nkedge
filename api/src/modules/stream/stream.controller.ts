import {
  Controller,
  Query,
  Sse,
  type BeforeApplicationShutdown,
  type MessageEvent,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  Observable,
  Subject,
  interval,
  map,
  merge,
  takeUntil,
  throttleTime,
} from 'rxjs';

import { BarStreamService } from './bar-stream.service';
import { QuoteStreamService } from './quote-stream.service';
import {
  barsQuerySchema,
  quotesQuerySchema,
  type BarsQuery,
  type QuotesQuery,
} from './stream.schemas';
import { Allow, fromQuery } from '@core/auth';

const HEARTBEAT_MS = 15_000;
const CLOCK_MS = 1000;

@ApiTags('stream')
@Controller('stream')
export class StreamController implements BeforeApplicationShutdown {
  private readonly closing = new Subject<void>();

  constructor(
    private readonly stream: QuoteStreamService,
    private readonly barStream: BarStreamService,
  ) {}

  beforeApplicationShutdown(): void {
    this.closing.next();
  }

  @Allow(['instrument', 'view', fromQuery('instrument')])
  @Sse('bars')
  bars(
    @Query({ schema: barsQuerySchema }) query: BarsQuery,
  ): Observable<MessageEvent> {
    return merge(
      this.barStream
        .bars({
          instrument: query.instrument,
          stepMs: query.step * 1000,
          offsetMs: query.offset * 1000,
          side: query.price,
        })
        .pipe(map((bar): MessageEvent => ({ type: 'bar', data: bar }))),
      this.stream.quotes([query.instrument]).pipe(
        throttleTime(CLOCK_MS),
        map((quote): MessageEvent => ({
          type: 'clock',
          data: { at: quote.time },
        })),
      ),
      interval(HEARTBEAT_MS).pipe(
        map((): MessageEvent => ({ type: 'ping', data: '' })),
      ),
    ).pipe(takeUntil(this.closing));
  }

  @Allow(['instrument', 'view', fromQuery('instruments', { many: true })])
  @Sse('quotes')
  quotes(
    @Query({ schema: quotesQuerySchema }) query: QuotesQuery,
  ): Observable<MessageEvent> {
    return merge(
      this.stream
        .quotes(query.instruments)
        .pipe(map((quote): MessageEvent => ({ type: 'quote', data: quote }))),
      interval(HEARTBEAT_MS).pipe(
        map((): MessageEvent => ({ type: 'ping', data: '' })),
      ),
    ).pipe(takeUntil(this.closing));
  }
}
