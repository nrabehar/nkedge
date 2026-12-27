import { Module } from '@nestjs/common';

import { ChannelsController } from './channels.controller';
import { InboxService } from './inbox.service';
import { NotificationAdminController } from './notification-admin.controller';
import { NotificationEventsService } from './notification-events.service';
import { NotificationsCoreModule } from './notifications-core.module';
import { NotificationPublisher } from './notification-publisher.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [NotificationsCoreModule],
  controllers: [
    NotificationsController,
    ChannelsController,
    NotificationAdminController,
  ],
  providers: [InboxService, NotificationEventsService, NotificationPublisher],
})
export class NotificationsModule {}
