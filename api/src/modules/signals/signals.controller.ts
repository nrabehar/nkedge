import {
  Controller,
  Get,
  Param,
  Query,
  Sse,
  type BeforeApplicationShutdown,
  type MessageEvent,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  from,
  interval,
  map,
  merge,
  mergeMap,
  Observable,
  EMPTY,
  Subject,
  takeUntil,
} from 'rxjs';

import { CurrentPrincipal, Platform } from '@core/auth';
import type { Principal } from '@core/principal';
import type { SignalEvent } from '#/signal-engine';
import { SignalDetailService } from './signal-detail.service';
import { SignalEventsService } from './signal-events.service';
import { SignalFeedService } from './signal-feed.service';
import { SignalRecordService } from './signal-record.service';
import {
  idParamSchema,
  recordQuerySchema,
  signalListQuerySchema,
  type RecordQuery,
  type SignalListQuery,
} from './signals.schemas';
import type {
  SignalDetailView,
  SignalRecordView,
  SignalView,
  TrackView,
} from './signals.types';

const HEARTBEAT_MS = 15_000;

@ApiTags('signals')
@Controller('signals')
export class SignalsController implements BeforeApplicationShutdown {
  private readonly closing = new Subject<void>();

  constructor(
    private readonly feed: SignalFeedService,
    private readonly records: SignalRecordService,
    private readonly details: SignalDetailService,
    private readonly events: SignalEventsService,
  ) {}

  beforeApplicationShutdown(): void {
    this.closing.next();
  }

  @Platform('use_signals')
  @Get()
  list(
    @Query({ schema: signalListQuerySchema }) query: SignalListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SignalView[]> {
    return this.feed.list(principal, query);
  }

  @Platform('use_signals')
  @Get('tracks')
  tracks(@CurrentPrincipal() principal: Principal): Promise<TrackView[]> {
    return this.feed.tracks(principal);
  }

  @Platform('use_signals')
  @Get('tracks/:id')
  track(
    @Param('id', { schema: idParamSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TrackView> {
    return this.feed.track(principal, id);
  }

  @Platform('use_signals')
  @Get('record')
  results(
    @Query({ schema: recordQuerySchema }) query: RecordQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SignalRecordView> {
    return this.records.record(principal, query.kind);
  }

  @Platform('use_signals')
  @Get(':id/detail')
  detail(
    @Param('id', { schema: idParamSchema }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SignalDetailView> {
    return this.details.detail(principal, id);
  }

  @Platform('use_signals')
  @Sse('stream')
  stream(@CurrentPrincipal() principal: Principal): Observable<MessageEvent> {
    return merge(
      this.events.events.pipe(
        mergeMap((event) => this.toMessage(principal, event)),
      ),
      interval(HEARTBEAT_MS).pipe(
        map((): MessageEvent => ({ type: 'ping', data: '' })),
      ),
    ).pipe(takeUntil(this.closing));
  }

  private toMessage(
    principal: Principal,
    event: SignalEvent,
  ): Observable<MessageEvent> {
    if (event.kind === 'track') {
      return from([{ type: 'track', data: { id: event.id } }]);
    }
    return from(this.feed.one(principal, event.id)).pipe(
      mergeMap((signal) =>
        signal ? from([{ type: 'signal', data: signal }]) : EMPTY,
      ),
    );
  }
}
