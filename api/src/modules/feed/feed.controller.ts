import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { feedQuerySchema, type FeedQuery } from './feed.schemas';
import { FeedService } from './feed.service';
import type { FeedRow } from './feed.logic';
import { Platform } from '@core/auth/access.decorators';

@ApiTags('feed')
@Platform('use_market')
@Controller('feed')
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  @Get()
  async rows(
    @Query({ schema: feedQuerySchema }) query: FeedQuery,
  ): Promise<{ rows: FeedRow[] }> {
    return { rows: await this.feed.rows(query.url) };
  }
}
