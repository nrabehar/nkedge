import { Injectable } from '@nestjs/common';

import { badRequest, notFound } from '@common/errors/api.errors';
import { ConfigService } from '$config/config.service';
import type { FeedRow } from '#/feed/feed.logic';
import { FeedService } from '#/feed/feed.service';
import { fundamentalsAddress } from './fundamentals.logic';

@Injectable()
export class FundamentalsService {
  constructor(
    private readonly config: ConfigService,
    private readonly feed: FeedService,
  ) {}

  catalog(): { configured: boolean; datasets: string[] } {
    const { fundamentalsUrl, datasets } = this.config.feed;
    return { configured: fundamentalsUrl !== '', datasets };
  }

  async rows(dataset: string, symbol: string): Promise<FeedRow[]> {
    const { fundamentalsUrl, datasets } = this.config.feed;
    if (fundamentalsUrl === '') throw notFound('fundamentals_not_configured');
    if (!datasets.includes(dataset)) {
      throw notFound('fundamentals_unknown_dataset', `dataset '${dataset}'`);
    }
    const address = fundamentalsAddress(fundamentalsUrl, dataset, symbol);
    if (!address) throw badRequest('fundamentals_bad_request');
    return this.feed.rows(address);
  }
}
