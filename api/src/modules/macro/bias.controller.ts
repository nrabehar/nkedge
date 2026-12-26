import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { notFound } from '@common/errors/api.errors';
import { Platform } from '@core/auth';
import {
  BiasReader,
  BiasStore,
  type BiasBoard,
  type InstrumentBias,
  type StoredSnapshot,
} from '#/macro-bias';
import {
  biasHistoryQuerySchema,
  idParamSchema,
  subjectParamSchema,
  type BiasHistoryQuery,
} from './macro.schemas';

@ApiTags('macro')
@Platform('use_fundamentals')
@Controller('macro/bias')
export class BiasController {
  constructor(
    private readonly reader: BiasReader,
    private readonly store: BiasStore,
  ) {}

  @Get()
  board(): Promise<BiasBoard> {
    return this.reader.board();
  }

  @Get('instruments/:id')
  async instrument(
    @Param('id', { schema: idParamSchema }) id: string,
  ): Promise<InstrumentBias> {
    const bias = await this.reader.instrumentById(id);
    if (!bias) throw notFound('instrument_without_bias');
    return bias;
  }

  @Get('subjects/:subject/history')
  history(
    @Param('subject', { schema: subjectParamSchema }) subject: string,
    @Query({ schema: biasHistoryQuerySchema }) query: BiasHistoryQuery,
  ): Promise<StoredSnapshot[]> {
    return this.store.history(subject, query.from, query.to, query.limit);
  }
}
