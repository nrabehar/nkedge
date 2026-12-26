import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { REDIS_CLIENT } from '@core/redis';
import {
  encodeMacroChange,
  MACRO_EVENTS_CHANNEL,
  type MacroChange,
} from '#/macro-data';

@Injectable()
export class MacroPublisher {
  private readonly logger = new Logger(MacroPublisher.name);

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async announce(
    kind: MacroChange['kind'],
    ids: readonly string[],
  ): Promise<void> {
    for (const id of ids) {
      await this.redis
        .publish(MACRO_EVENTS_CHANNEL, encodeMacroChange({ kind, id }))
        .catch((error: unknown) => {
          this.logger.warn(`publish failed: ${String(error)}`);
        });
    }
  }
}
