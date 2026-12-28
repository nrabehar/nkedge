import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ApiError } from '@common/errors/api.errors';
import { REDIS_CLIENT } from '@core/redis';
import { NotificationSettingsService } from './notification-settings.service';

const KEY = 'nkedge:notifications:tests:';
const HOUR_SECONDS = 3600;

@Injectable()
export class TestQuota {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly settings: NotificationSettingsService,
  ) {}

  async take(owner: string): Promise<void> {
    const { testsPerHour } = await this.settings.current();
    const key = `${KEY}${owner}:${Math.floor(Date.now() / 1000 / HOUR_SECONDS)}`;
    const used = await this.redis.incr(key);
    if (used === 1) await this.redis.expire(key, HOUR_SECONDS);
    if (used > testsPerHour) {
      throw new ApiError('too_many_tests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}
