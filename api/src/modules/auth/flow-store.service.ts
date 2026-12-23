import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { z } from 'zod';

import { randomId } from '@core/auth/tokens';
import { REDIS_CLIENT } from '@core/redis/redis.constants';

export type FlowKind = 'oauth' | 'webauthn' | 'device' | 'code';

@Injectable()
export class FlowStore {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  private key(kind: FlowKind, id: string): string {
    return `auth:flow:${kind}:${id}`;
  }

  async put(
    kind: FlowKind,
    data: unknown,
    ttlSeconds: number,
    id = randomId(),
  ): Promise<string> {
    await this.redis.set(
      this.key(kind, id),
      JSON.stringify(data),
      'EX',
      ttlSeconds,
    );
    return id;
  }

  async take<T>(
    kind: FlowKind,
    id: string,
    schema: z.ZodType<T>,
  ): Promise<T | null> {
    if (!/^[A-Za-z0-9_-]{8,200}$/.test(id)) return null;
    const raw = await this.redis.getdel(this.key(kind, id));
    if (!raw) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  }
}
