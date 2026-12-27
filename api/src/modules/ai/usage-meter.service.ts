import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { REDIS_CLIENT } from '@core/redis';
import type { AccountUsage } from './ai-limits';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const PREFIX = 'nkedge:ai:usage';

const keysOf = (account: string, now: number) => {
  const minute = Math.floor(now / MINUTE_MS);
  const day = Math.floor(now / DAY_MS);
  const base = `${PREFIX}:${encodeURIComponent(account)}`;
  return {
    minuteRequests: `${base}:m:${minute}:r`,
    minuteTokens: `${base}:m:${minute}:t`,
    dayRequests: `${base}:d:${day}:r`,
    dayTokens: `${base}:d:${day}:t`,
  };
};

@Injectable()
export class UsageMeter {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async usage(account: string, now = Date.now()): Promise<AccountUsage> {
    const keys = keysOf(account, now);
    const [minuteRequests, minuteTokens, dayRequests, dayTokens] =
      await this.redis.mget(
        keys.minuteRequests,
        keys.minuteTokens,
        keys.dayRequests,
        keys.dayTokens,
      );
    return {
      minuteRequests: Number(minuteRequests ?? 0),
      minuteTokens: Number(minuteTokens ?? 0),
      dayRequests: Number(dayRequests ?? 0),
      dayTokens: Number(dayTokens ?? 0),
    };
  }

  async reserve(account: string, now = Date.now()): Promise<void> {
    const keys = keysOf(account, now);
    await this.redis
      .multi()
      .incr(keys.minuteRequests)
      .pexpire(keys.minuteRequests, 2 * MINUTE_MS)
      .incr(keys.dayRequests)
      .pexpire(keys.dayRequests, 2 * DAY_MS)
      .exec();
  }

  async addTokens(
    account: string,
    tokens: number,
    now = Date.now(),
  ): Promise<void> {
    if (tokens <= 0) return;
    const keys = keysOf(account, now);
    await this.redis
      .multi()
      .incrby(keys.minuteTokens, tokens)
      .pexpire(keys.minuteTokens, 2 * MINUTE_MS)
      .incrby(keys.dayTokens, tokens)
      .pexpire(keys.dayTokens, 2 * DAY_MS)
      .exec();
  }
}
