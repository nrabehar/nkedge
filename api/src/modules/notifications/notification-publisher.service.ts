import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { REDIS_CLIENT } from '@core/redis';
import {
  encodeNotificationEvent,
  NOTIFICATION_EVENTS_CHANNEL,
  type NotificationEvent,
} from './notification-events';

@Injectable()
export class NotificationPublisher {
  private readonly logger = new Logger(NotificationPublisher.name);

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async publish(event: NotificationEvent): Promise<void> {
    await this.redis
      .publish(NOTIFICATION_EVENTS_CHANNEL, encodeNotificationEvent(event))
      .catch((error: unknown) => {
        this.logger.warn(`event not published: ${String(error)}`);
      });
  }
}
