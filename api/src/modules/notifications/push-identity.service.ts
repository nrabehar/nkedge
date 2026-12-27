import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { isUniqueViolation, PrismaService } from '@core/database';
import { SecretStore } from './secret-store.service';
import { newPushIdentity, type PushIdentity } from './web-push';

const KIND = 'push';
const configSchema = z.object({ publicKey: z.string(), secret: z.string() });

@Injectable()
export class PushIdentityService {
  private known?: PushIdentity;

  constructor(
    private readonly prisma: PrismaService,
    private readonly secrets: SecretStore,
  ) {}

  async current(): Promise<PushIdentity> {
    this.known ??= (await this.stored()) ?? (await this.create());
    return this.known;
  }

  private async stored(): Promise<PushIdentity | undefined> {
    const row = await this.prisma.messageSender.findUnique({
      where: { kind: KIND },
    });
    if (!row) return undefined;
    const { publicKey, secret } = configSchema.parse(row.config);
    const { privateKey = '' } = await this.secrets.read(secret);
    return { publicKey, privateKey };
  }

  private async create(): Promise<PushIdentity> {
    const identity = newPushIdentity();
    const secret = `push.${randomUUID()}`;
    await this.secrets.save(secret, { privateKey: identity.privateKey });
    try {
      await this.prisma.messageSender.create({
        data: {
          kind: KIND,
          config: { publicKey: identity.publicKey, secret },
          testedAt: new Date(),
        },
      });
      return identity;
    } catch (error) {
      await this.secrets.forget(secret);
      const winner = isUniqueViolation(error) ? await this.stored() : undefined;
      if (!winner) throw error;
      return winner;
    }
  }
}
