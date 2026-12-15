import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { ConfigService } from '$config/config.service';
import { REDIS_CLIENT } from '@core/redis/redis.constants';

const KEY = 'nkedge:collector:leader';
const RENEW_SCRIPT =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end";
const RELEASE_SCRIPT =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

@Injectable()
export class LeaderLock {
  private readonly token = randomUUID();

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly config: ConfigService,
  ) {}

  get ttlMs(): number {
    return this.config.collector.lockTtlMs;
  }

  async acquire(): Promise<boolean> {
    const result = await this.redis.set(
      KEY,
      this.token,
      'PX',
      this.ttlMs,
      'NX',
    );
    return result === 'OK';
  }

  async renew(): Promise<boolean> {
    const result = await this.redis.eval(
      RENEW_SCRIPT,
      1,
      KEY,
      this.token,
      this.ttlMs,
    );
    return result === 1;
  }

  async release(): Promise<void> {
    await this.redis.eval(RELEASE_SCRIPT, 1, KEY, this.token);
  }
}
