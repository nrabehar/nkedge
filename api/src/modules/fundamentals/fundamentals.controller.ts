import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import type { FeedRow } from '#/feed/feed.logic';
import {
  fundamentalsQuerySchema,
  type FundamentalsQuery,
} from './fundamentals.schemas';
import { FundamentalsService } from './fundamentals.service';
import { Platform } from '@core/auth/access.decorators';

@ApiTags('fundamentals')
@Platform('use_market')
@Controller('fundamentals')
export class FundamentalsController {
  constructor(private readonly fundamentals: FundamentalsService) {}

  @Get('datasets')
  datasets(): { configured: boolean; datasets: string[] } {
    return this.fundamentals.catalog();
  }

  @Get()
  async rows(
    @Query({ schema: fundamentalsQuerySchema }) query: FundamentalsQuery,
  ): Promise<{ rows: FeedRow[] }> {
    return { rows: await this.fundamentals.rows(query.dataset, query.symbol) };
  }
}
