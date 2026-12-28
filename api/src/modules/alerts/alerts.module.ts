import { Module } from '@nestjs/common';

import { NotificationsCoreModule } from '#/notifications';
import { MarketScannerCoreModule } from '#/market-scanner';
import { AlertsCoreModule } from './alerts-core.module';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';

@Module({
  imports: [AlertsCoreModule, MarketScannerCoreModule, NotificationsCoreModule],
  controllers: [AlertsController],
  providers: [AlertsService],
})
export class AlertsModule {}
