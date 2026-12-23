import { Controller, Query, Sse, type MessageEvent } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Observable, interval, map, merge, throttleTime } from 'rxjs';

import { BarStreamService } from './bar-stream.service';
import { QuoteStreamService } from './quote-stream.service';
import {
  barsQuerySchema,
  quotesQuerySchema,
  ticksQuerySchema,
  type BarsQuery,
  type QuotesQuery,
  type TicksQuery,
} from './stream.schemas';
import { Allow, fromQuery } from '@core/auth/access.decorators';

const HEARTBEAT_MS = 15_000;
const CLOCK_MS = 1000;

@ApiTags('stream')
@Controller('stream')
export class StreamController {
  constructor(
    private readonly stream: QuoteStreamService,
    private readonly barStream: BarStreamService,
  ) {}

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
    );
  }

  @Allow(['instrument', 'view', fromQuery('instrument')])
  @Sse('ticks')
  ticks(
    @Query({ schema: ticksQuerySchema }) query: TicksQuery,
  ): Observable<MessageEvent> {
    return merge(
      this.barStream
        .ticks({
          instrument: query.instrument,
          ticks: query.count,
          side: query.price,
        })
        .pipe(
          map((event): MessageEvent =>
            event.type === 'snapshot'
              ? { type: 'snapshot', data: event.bars }
              : { type: 'bar', data: event.bar },
          ),
        ),
      interval(HEARTBEAT_MS).pipe(
        map((): MessageEvent => ({ type: 'ping', data: '' })),
      ),
    );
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
    );
  }
}
