import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';

import { CurrentPrincipal, Platform } from '@core/auth';
import type { Principal } from '@core/principal';
import {
  calendarQuerySchema,
  newsQuerySchema,
  type CalendarQuery,
  type NewsQuery,
} from './economy.schemas';
import { EconomyService } from './economy.service';
import type { CalendarEntry, NewsView, ReleaseDetail } from './economy.types';

@ApiTags('economy')
@Platform('use_fundamentals')
@Controller('economy')
export class EconomyController {
  constructor(private readonly economy: EconomyService) {}

  @Get('calendar')
  calendar(
    @Query({ schema: calendarQuerySchema }) query: CalendarQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<CalendarEntry[]> {
    return this.economy.calendar(principal, query);
  }

  @Get('releases/:id')
  release(
    @Param('id', { schema: z.uuid() }) id: string,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReleaseDetail> {
    return this.economy.release(principal, id);
  }

  @Get('news')
  news(
    @Query({ schema: newsQuerySchema }) query: NewsQuery,
  ): Promise<NewsView[]> {
    return this.economy.news(query);
  }
}
