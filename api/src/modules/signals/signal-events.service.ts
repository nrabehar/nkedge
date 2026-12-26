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
  decodeSignalEvent,
  SIGNAL_EVENTS_CHANNEL,
  type SignalEvent,
} from '#/signal-engine';

@Injectable()
export class SignalEventsService implements OnModuleDestroy {
  private readonly logger = new Logger(SignalEventsService.name);
  private readonly subscriber: Redis;
  readonly events: Observable<SignalEvent>;

  constructor(@Inject(REDIS_CLIENT) redis: Redis) {
    this.subscriber = redis.duplicate({ lazyConnect: true });
    this.events = new Observable<SignalEvent>((observer) => {
      const listen = (channel: string, message: string): void => {
        if (channel !== SIGNAL_EVENTS_CHANNEL) return;
        const event = decodeSignalEvent(message);
        if (event) observer.next(event);
      };
      this.subscriber.on('message', listen);
      void this.subscriber
        .subscribe(SIGNAL_EVENTS_CHANNEL)
        .catch((error: unknown) => {
          this.logger.error(`subscribe failed: ${String(error)}`);
        });
      return () => {
        this.subscriber.off('message', listen);
        void this.subscriber
          .unsubscribe(SIGNAL_EVENTS_CHANNEL)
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
