import { Module } from '@nestjs/common';

import { FeedModule } from '#/feed/feed.module';
import { FundamentalsController } from './fundamentals.controller';
import { FundamentalsService } from './fundamentals.service';

@Module({
  imports: [FeedModule],
  controllers: [FundamentalsController],
  providers: [FundamentalsService],
})
export class FundamentalsModule {}
