import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { Observable, share } from 'rxjs';

import { REDIS_CLIENT } from '@core/redis';
import {
  decodeNotificationEvent,
  NOTIFICATION_EVENTS_CHANNEL,
  type NotificationEvent,
} from './notification-events';

@Injectable()
export class NotificationEventsService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationEventsService.name);
  private readonly subscriber: Redis;
  readonly events: Observable<NotificationEvent>;

  constructor(@Inject(REDIS_CLIENT) redis: Redis) {
    this.subscriber = redis.duplicate({ lazyConnect: true });
    this.events = new Observable<NotificationEvent>((observer) => {
      const listen = (channel: string, message: string): void => {
        if (channel !== NOTIFICATION_EVENTS_CHANNEL) return;
        const event = decodeNotificationEvent(message);
        if (event) observer.next(event);
      };
      this.subscriber.on('message', listen);
      void this.subscriber
        .subscribe(NOTIFICATION_EVENTS_CHANNEL)
        .catch((error: unknown) => {
          this.logger.error(`subscribe failed: ${String(error)}`);
        });
      return () => {
        this.subscriber.off('message', listen);
        void this.subscriber
          .unsubscribe(NOTIFICATION_EVENTS_CHANNEL)
          .catch(() => undefined);
      };
    }).pipe(share());
  }

  async onModuleDestroy(): Promise<void> {
    if (this.subscriber.status !== 'end' && this.subscriber.status !== 'wait') {
      await this.subscriber.quit();
    }
  }
}
