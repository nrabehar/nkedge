import { Module } from '@nestjs/common';

import { SignalSettingsService } from '#/signal-engine';
import { SignalEventsService } from './signal-events.service';
import { SignalFeedService } from './signal-feed.service';
import { SignalModelsController } from './signal-models.controller';
import { SignalModelsService } from './signal-models.service';
import { SignalsController } from './signals.controller';

@Module({
  controllers: [SignalsController, SignalModelsController],
  providers: [
    SignalEventsService,
    SignalFeedService,
    SignalModelsService,
    SignalSettingsService,
  ],
})
export class SignalsModule {}
