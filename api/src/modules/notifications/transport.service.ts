import { Injectable } from '@nestjs/common';

import { toDeliveryError } from './delivery-error';
import type { OutgoingMessage } from './message';
import type { ChannelKind } from './notification-types';
import { NotificationSettingsService } from './notification-settings.service';
import type { SendContext } from './transport.types';
import { DiscordTransport } from './transports/discord.transport';
import { EmailTransport } from './transports/email.transport';
import { PushTransport } from './transports/push.transport';
import { TelegramTransport } from './transports/telegram.transport';
import { WebhookTransport } from './transports/webhook.transport';

interface Transport {
  send(message: OutgoingMessage, context: SendContext): Promise<void>;
}

@Injectable()
export class TransportService {
  private readonly transports: Record<ChannelKind, Transport>;

  constructor(
    private readonly settings: NotificationSettingsService,
    push: PushTransport,
    telegram: TelegramTransport,
    email: EmailTransport,
    discord: DiscordTransport,
    webhook: WebhookTransport,
  ) {
    this.transports = { push, telegram, email, discord, webhook };
  }

  async send(
    kind: ChannelKind,
    destination: Pick<SendContext, 'config' | 'secret'>,
    message: OutgoingMessage,
  ): Promise<void> {
    const settings = await this.settings.current();
    try {
      await this.transports[kind].send(message, {
        ...destination,
        timeoutMs: settings.sendTimeoutSeconds * 1000,
        usefulSeconds: settings.tooLateMinutes * 60,
        internalHosts: settings.internalHosts,
      });
    } catch (error) {
      throw toDeliveryError(error);
    }
  }
}
