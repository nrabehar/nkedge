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
import {
  Allow,
  Authenticated,
  CurrentPrincipal,
  fromParam,
  fromQuery,
} from '@core/auth/access.decorators';
import type { Principal } from '@core/auth/principal';

const idSchema = z.uuid();

@ApiTags('chart')
@Controller()
export class ChartController {
  constructor(private readonly chart: ChartService) {}

  @Authenticated()
  @Get('instruments')
  instruments(
    @Query({ schema: instrumentQuerySchema }) query: InstrumentQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<InstrumentSummary[]> {
    return this.chart.instruments(query, principal);
  }

  @Allow(['instrument', 'view', fromParam('id')])
  @Get('instruments/:id')
  instrument(
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<InstrumentSummary> {
    return this.chart.instrument(id);
  }

  @Allow(['instrument', 'view', fromParam('id')])
  @Get('instruments/:id/details')
  details(
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<InstrumentDetails> {
    return this.chart.instrumentDetails(id);
  }

  @Authenticated()
  @Get('limits')
  limits(): typeof CHART_LIMITS {
    return CHART_LIMITS;
  }

  @Authenticated()
  @Get('resolutions')
  resolutions(): Promise<{ code: string; seconds: number | null }[]> {
    return this.chart.resolutions();
  }

  @Allow(['instrument', 'view', fromQuery('instrument')])
  @Get('candles')
  candles(
    @Query({ schema: candleQuerySchema }) query: CandleQuery,
  ): Promise<CandleSeries> {
    return this.chart.candles(query);
  }
}
