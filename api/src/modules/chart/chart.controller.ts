import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';

import {
  CHART_LIMITS,
  candleQuerySchema,
  instrumentQuerySchema,
  type CandleQuery,
  type InstrumentQuery,
} from './chart.schemas';
import { ChartService } from './chart.service';
import type {
  CandleSeries,
  InstrumentDetails,
  InstrumentSummary,
} from './chart.types';

const idSchema = z.uuid();

@ApiTags('chart')
@Controller()
export class ChartController {
  constructor(private readonly chart: ChartService) {}

  @Get('instruments')
  instruments(
    @Query({ schema: instrumentQuerySchema }) query: InstrumentQuery,
  ): Promise<InstrumentSummary[]> {
    return this.chart.instruments(query);
  }

  @Get('instruments/:id')
  instrument(
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<InstrumentSummary> {
    return this.chart.instrument(id);
  }

  @Get('instruments/:id/details')
  details(
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<InstrumentDetails> {
    return this.chart.instrumentDetails(id);
  }

  @Get('limits')
  limits(): typeof CHART_LIMITS {
    return CHART_LIMITS;
  }

  @Get('resolutions')
  resolutions(): Promise<{ code: string; seconds: number | null }[]> {
    return this.chart.resolutions();
  }

  @Get('candles')
  candles(
    @Query({ schema: candleQuerySchema }) query: CandleQuery,
  ): Promise<CandleSeries> {
    return this.chart.candles(query);
  }
}
