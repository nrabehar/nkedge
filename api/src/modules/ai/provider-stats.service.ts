import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { REDIS_CLIENT } from '@core/redis';
import { DEFAULT_STATS, type ProviderStats } from './ai-ranking';

const PREFIX = 'nkedge:ai:stats';
const SMOOTHING = 0.2;
const STATS_TTL_MS = 7 * 86_400_000;
const IN_FLIGHT_TTL_MS = 360_000;

const statsKey = (id: string) => `${PREFIX}:${id}`;
const flightKey = (id: string) => `${PREFIX}:${id}:in-flight`;

const numberOr = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return value !== undefined && Number.isFinite(parsed) ? parsed : fallback;
};

const smooth = (previous: number, sample: number): number =>
  previous + SMOOTHING * (sample - previous);

@Injectable()
export class ProviderStatsService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async read(ids: readonly string[]): Promise<Map<string, ProviderStats>> {
    const entries = await Promise.all(
      ids.map(async (id): Promise<[string, ProviderStats]> => {
        const [fields, inFlight] = await Promise.all([
          this.redis.hgetall(statsKey(id)),
          this.redis.get(flightKey(id)),
        ]);
        return [
          id,
          {
            latencyMs: numberOr(fields.latencyMs, DEFAULT_STATS.latencyMs),
            reliability: numberOr(
              fields.reliability,
              DEFAULT_STATS.reliability,
            ),
            agreement: numberOr(fields.agreement, DEFAULT_STATS.agreement),
            inFlight: Math.max(0, numberOr(inFlight ?? undefined, 0)),
          },
        ];
      }),
    );
    return new Map(entries);
  }

  async acquire(id: string, slots: number): Promise<boolean> {
    const key = flightKey(id);
    const count = await this.redis.incr(key);
    await this.redis.pexpire(key, IN_FLIGHT_TTL_MS);
    if (count <= slots) return true;
    await this.redis.decr(key);
    return false;
  }

  async release(id: string): Promise<void> {
    const key = flightKey(id);
    const left = await this.redis.decr(key);
    if (left <= 0) await this.redis.del(key);
  }

  async succeeded(id: string, latencyMs: number): Promise<void> {
    const current = (await this.read([id])).get(id) ?? DEFAULT_STATS;
    await this.write(id, {
      latencyMs: smooth(current.latencyMs, latencyMs),
      reliability: smooth(current.reliability, 1),
    });
  }

  async failed(id: string): Promise<void> {
    const current = (await this.read([id])).get(id) ?? DEFAULT_STATS;
    await this.write(id, { reliability: smooth(current.reliability, 0) });
  }

  async agreed(id: string, agreement: number): Promise<void> {
    const current = (await this.read([id])).get(id) ?? DEFAULT_STATS;
    await this.write(id, { agreement: smooth(current.agreement, agreement) });
  }

  async forget(id: string): Promise<void> {
    await this.redis.del(statsKey(id));
  }

  private async write(
    id: string,
    fields: Partial<Record<'latencyMs' | 'reliability' | 'agreement', number>>,
  ): Promise<void> {
    await this.redis
      .multi()
      .hset(statsKey(id), fields)
      .pexpire(statsKey(id), STATS_TTL_MS)
      .exec();
  }
}
