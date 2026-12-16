import { Controller, Query, Sse, type MessageEvent } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Observable, interval, map, merge } from 'rxjs';

import { QuoteStreamService } from './quote-stream.service';
import { quotesQuerySchema, type QuotesQuery } from './stream.schemas';

const HEARTBEAT_MS = 15_000;

@ApiTags('stream')
@Controller('stream')
export class StreamController {
  constructor(private readonly stream: QuoteStreamService) {}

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
