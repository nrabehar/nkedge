import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Platform } from '@core/auth';
import { MacroReadsService } from './macro-reads.service';
import {
  documentsQuerySchema,
  eventsQuerySchema,
  idParamSchema,
  observationsQuerySchema,
  seriesQuerySchema,
  type DocumentsQuery,
  type EventsQuery,
  type ObservationsQuery,
  type SeriesQuery,
} from './macro.schemas';
import type {
  DocumentDetailView,
  DocumentView,
  EventView,
  ObservationView,
  SeriesView,
} from './macro.types';

@ApiTags('macro')
@Platform('use_fundamentals')
@Controller('macro')
export class MacroController {
  constructor(private readonly reads: MacroReadsService) {}

  @Get('events')
  events(
    @Query({ schema: eventsQuerySchema }) query: EventsQuery,
  ): Promise<EventView[]> {
    return this.reads.events(query);
  }

  @Get('series')
  series(
    @Query({ schema: seriesQuerySchema }) query: SeriesQuery,
  ): Promise<SeriesView[]> {
    return this.reads.series(query);
  }

  @Get('series/:id/observations')
  observations(
    @Param('id', { schema: idParamSchema }) id: string,
    @Query({ schema: observationsQuerySchema }) query: ObservationsQuery,
  ): Promise<ObservationView[]> {
    return this.reads.observations(id, query);
  }

  @Get('documents')
  documents(
    @Query({ schema: documentsQuerySchema }) query: DocumentsQuery,
  ): Promise<DocumentView[]> {
    return this.reads.documents(query);
  }

  @Get('documents/:id')
  document(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<DocumentDetailView> {
    return this.reads.document(id);
  }
}
