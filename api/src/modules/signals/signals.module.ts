import { Module } from '@nestjs/common';

import { MacroBiasModule } from '#/macro-bias';
import { SignalSettingsService } from '#/signal-engine';
import { SignalDetailService } from './signal-detail.service';
import { SignalEventsService } from './signal-events.service';
import { SignalFeedService } from './signal-feed.service';
import { SignalModelsController } from './signal-models.controller';
import { SignalModelsService } from './signal-models.service';
import { SignalRecordService } from './signal-record.service';
import { SignalsController } from './signals.controller';
import { VisibleInstruments } from './visible-instruments.service';

@Module({
  imports: [MacroBiasModule],
  controllers: [SignalsController, SignalModelsController],
  providers: [
    SignalEventsService,
    SignalFeedService,
    SignalModelsService,
    SignalDetailService,
    SignalRecordService,
    VisibleInstruments,
    SignalSettingsService,
  ],
})
export class SignalsModule {}
