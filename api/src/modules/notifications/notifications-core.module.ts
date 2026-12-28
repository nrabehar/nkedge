import { Module } from '@nestjs/common';

import { ConfigModule } from '$config/config.module';
import { DatabaseModule } from '@core/database';
import { RedisModule } from '@core/redis';
import { VaultModule } from '@core/vault';
import { ChannelsService } from './channels.service';
import { Dispatcher } from './dispatcher.service';
import { NotificationCleaner } from './notification-cleaner.service';
import { NotificationPublisher } from './notification-publisher.service';
import { NotificationSettingsService } from './notification-settings.service';
import { Notifier } from './notifier.service';
import { PreferencesService } from './preferences.service';
import { ProofsService } from './proofs.service';
import { PushIdentityService } from './push-identity.service';
import { SecretStore } from './secret-store.service';
import { SendersService } from './senders.service';
import { TelegramLinks } from './telegram-links.service';
import { TestQuota } from './test-quota.service';
import { TransportService } from './transport.service';
import { DiscordTransport } from './transports/discord.transport';
import { EmailTransport } from './transports/email.transport';
import { PushTransport } from './transports/push.transport';
import { TelegramTransport } from './transports/telegram.transport';
import { WebhookTransport } from './transports/webhook.transport';

const SHARED = [
  ChannelsService,
  Dispatcher,
  NotificationCleaner,
  NotificationSettingsService,
  Notifier,
  PreferencesService,
  SendersService,
  TelegramLinks,
];

@Module({
  imports: [ConfigModule, DatabaseModule, RedisModule, VaultModule],
  providers: [
    ...SHARED,
    NotificationPublisher,
    ProofsService,
    PushIdentityService,
    SecretStore,
    TestQuota,
    TransportService,
    DiscordTransport,
    EmailTransport,
    PushTransport,
    TelegramTransport,
    WebhookTransport,
  ],
  exports: SHARED,
})
export class NotificationsCoreModule {}
