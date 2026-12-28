import { createHash, randomInt, randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { z } from 'zod';

import { badRequest } from '@common/errors/api.errors';
import { REDIS_CLIENT } from '@core/redis';

const KEY = 'nkedge:notifications:proof:';
const LIFE_SECONDS = 1800;
const CODE_ATTEMPTS = 5;

const proofSchema = z.object({
  owner: z.string(),
  fingerprint: z.string(),
  code: z.string().nullable(),
  attempts: z.number(),
});

const fingerprintOf = (subject: unknown): string =>
  createHash('sha256').update(JSON.stringify(subject)).digest('hex');

export const newCode = (): string => String(randomInt(100_000, 1_000_000));

@Injectable()
export class ProofsService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async issue(
    owner: string,
    subject: unknown,
    code: string | null = null,
  ): Promise<string> {
    const id = randomUUID();
    const fingerprint = fingerprintOf(subject);
    await this.redis.set(
      `${KEY}${id}`,
      JSON.stringify({ owner, fingerprint, code, attempts: 0 }),
      'EX',
      LIFE_SECONDS,
    );
    return id;
  }

  async use(
    owner: string,
    subject: unknown,
    id: string,
    code?: string,
  ): Promise<void> {
    const key = `${KEY}${id}`;
    const text = await this.redis.get(key);
    const proof = text ? proofSchema.parse(JSON.parse(text)) : undefined;
    if (
      !proof ||
      proof.owner !== owner ||
      proof.fingerprint !== fingerprintOf(subject)
    ) {
      throw badRequest('test_required', 'send a test with these details first');
    }
    if (proof.code !== null && proof.code !== code) {
      const attempts = proof.attempts + 1;
      if (attempts >= CODE_ATTEMPTS) await this.redis.del(key);
      else
        await this.redis.set(
          key,
          JSON.stringify({ ...proof, attempts }),
          'KEEPTTL',
        );
      throw badRequest('wrong_code');
    }
    if ((await this.redis.del(key)) === 0) throw badRequest('test_required');
  }
}
