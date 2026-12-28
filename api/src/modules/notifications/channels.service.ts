import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { conflict, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { ConfigService } from '$config/config.service';
import type { NotificationChannel, Prisma } from '$prisma/client';
import type {
  ChannelInput,
  CreateChannel,
  RenewPush,
  UpdateChannel,
} from './channel-input';
import { DeliveryError } from './delivery-error';
import { TEST_MESSAGE } from './message';
import { NotificationPublisher } from './notification-publisher.service';
import { NotificationSettingsService } from './notification-settings.service';
import { CHANNEL_KINDS } from './notification-types';
import type {
  ChannelOptions,
  ChannelTest,
  ChannelView,
  CreatedChannel,
} from './notification.types';
import { PreferencesService } from './preferences.service';
import { newCode, ProofsService } from './proofs.service';
import { PushIdentityService } from './push-identity.service';
import { SecretStore, type SecretValues } from './secret-store.service';
import { SendersService } from './senders.service';
import { TelegramLinks } from './telegram-links.service';
import { TestQuota } from './test-quota.service';
import { TransportService } from './transport.service';
import { newSigningSecret } from './transports/webhook-signature';

const kindSchema = z.enum(CHANNEL_KINDS);
const configSchema = z.looseObject({ destination: z.string().default('') });

interface Destination {
  config: Prisma.InputJsonObject & { destination: string };
  secret: SecretValues;
}

const secretKey = (id: string): string => `channel.${id}`;

const viewOf = (row: NotificationChannel): ChannelView => ({
  id: row.id,
  kind: kindSchema.parse(row.kind),
  name: row.name,
  destination: configSchema.parse(row.config).destination,
  enabled: row.enabled,
  lastError: row.lastError,
  lastOkAt: row.lastOkAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

@Injectable()
export class ChannelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly secrets: SecretStore,
    private readonly transport: TransportService,
    private readonly proofs: ProofsService,
    private readonly quota: TestQuota,
    private readonly links: TelegramLinks,
    private readonly senders: SendersService,
    private readonly identity: PushIdentityService,
    private readonly settings: NotificationSettingsService,
    private readonly preferences: PreferencesService,
    private readonly publisher: NotificationPublisher,
  ) {}

  async list(owner: string): Promise<ChannelView[]> {
    const rows = await this.prisma.notificationChannel.findMany({
      where: { owner },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(viewOf);
  }

  async options(): Promise<ChannelOptions> {
    const [senders, identity, settings] = await Promise.all([
      this.senders.list(),
      this.identity.current(),
      this.settings.current(),
    ]);
    return {
      pushKey: identity.publicKey,
      telegramBot: senders.telegram?.username ?? null,
      email: senders.email !== null,
      maxChannels: settings.maxChannelsPerPerson,
    };
  }

  async test(owner: string, input: ChannelInput): Promise<ChannelTest> {
    await this.quota.take(owner);
    const destination = await this.destinationOf(owner, input);
    const code = input.kind === 'email' ? newCode() : null;
    await this.sendTest(input.kind, destination, code);
    return {
      proof: await this.proofs.issue(owner, input, code),
      needsCode: code !== null,
      destination: destination.config.destination,
    };
  }

  async create(owner: string, body: CreateChannel): Promise<CreatedChannel> {
    const { maxChannelsPerPerson } = await this.settings.current();
    const count = await this.prisma.notificationChannel.count({
      where: { owner },
    });
    if (count >= maxChannelsPerPerson) throw conflict('too_many_channels');
    const destination = await this.destinationOf(owner, body.input);
    await this.proofs.use(owner, body.input, body.proof, body.code);
    const id = randomUUID();
    await this.secrets.save(secretKey(id), destination.secret);
    const row = await this.prisma.notificationChannel.create({
      data: {
        id,
        owner,
        kind: body.input.kind,
        name: body.name,
        config: destination.config,
        lastOkAt: new Date(),
      },
    });
    await this.changed(owner);
    return {
      ...viewOf(row),
      signingSecret: destination.secret['signingSecret'] ?? null,
    };
  }

  async update(
    owner: string,
    id: string,
    body: UpdateChannel,
  ): Promise<ChannelView> {
    const row = await this.owned(owner, id);
    const data: Prisma.NotificationChannelUpdateInput = {
      name: body.name,
      enabled: body.enabled,
    };
    if (body.input && body.proof) {
      if (body.input.kind !== row.kind) throw conflict('channel_kind_fixed');
      const next = await this.destinationOf(owner, body.input);
      await this.proofs.use(owner, body.input, body.proof, body.code);
      const { signingSecret } = await this.secrets.read(secretKey(id));
      await this.secrets.save(secretKey(id), {
        ...next.secret,
        ...(signingSecret ? { signingSecret } : {}),
      });
      data.config = next.config;
    }
    if (body.enabled || body.input) {
      data.failures = 0;
      data.lastError = null;
    }
    const saved = await this.prisma.notificationChannel.update({
      where: { id },
      data,
    });
    await this.changed(owner);
    return viewOf(saved);
  }

  async testSaved(owner: string, id: string): Promise<void> {
    await this.quota.take(owner);
    const row = await this.owned(owner, id);
    await this.sendTest(kindSchema.parse(row.kind), {
      config: configSchema.parse(row.config),
      secret: await this.secrets.read(secretKey(id)),
    });
    await this.prisma.notificationChannel.update({
      where: { id },
      data: { failures: 0, lastError: null, lastOkAt: new Date() },
    });
    await this.changed(owner);
  }

  async signingSecret(owner: string, id: string): Promise<string> {
    await this.owned(owner, id);
    const { signingSecret } = await this.secrets.read(secretKey(id));
    if (!signingSecret) throw notFound('no_signing_secret');
    return signingSecret;
  }

  async remove(owner: string, id: string): Promise<void> {
    await this.owned(owner, id);
    await this.discard(id);
    await this.preferences.forgetChannel(owner, id);
    await this.changed(owner);
  }

  async renewPush(owner: string, body: RenewPush): Promise<void> {
    const rows = await this.prisma.notificationChannel.findMany({
      where: { owner, kind: 'push' },
      select: { id: true },
    });
    for (const { id } of rows) {
      const secret = await this.secrets.read(secretKey(id));
      if (secret['endpoint'] !== body.previous) continue;
      await this.secrets.save(secretKey(id), body.subscription);
      await this.changed(owner);
      return;
    }
    throw notFound('channel_not_found');
  }

  async destination(
    row: Pick<NotificationChannel, 'id' | 'config'>,
  ): Promise<{ config: Record<string, unknown>; secret: SecretValues }> {
    return {
      config: configSchema.parse(row.config),
      secret: await this.secrets.read(secretKey(row.id)),
    };
  }

  async discard(id: string): Promise<void> {
    await this.prisma.notificationChannel.deleteMany({ where: { id } });
    await this.secrets.forget(secretKey(id));
  }

  private async owned(owner: string, id: string): Promise<NotificationChannel> {
    const row = await this.prisma.notificationChannel.findFirst({
      where: { id, owner },
    });
    if (!row) throw notFound('channel_not_found');
    return row;
  }

  private changed(owner: string): Promise<void> {
    return this.publisher.publish({ owner, kind: 'channels' });
  }

  private sendTest(
    kind: ChannelInput['kind'],
    destination: { config: Record<string, unknown>; secret: SecretValues },
    code: string | null = null,
  ): Promise<void> {
    return this.transport.send(kind, destination, {
      ...TEST_MESSAGE,
      ...(code
        ? {
            title: `NkEdge: your code is ${code}`,
            body: `Type this code in NkEdge to finish: ${code}`,
          }
        : {}),
      id: randomUUID(),
      link: `${this.config.auth.publicOrigin}/notifications?tab=settings`,
      at: new Date(),
    });
  }

  private async destinationOf(
    owner: string,
    input: ChannelInput,
  ): Promise<Destination> {
    switch (input.kind) {
      case 'push': {
        const { kind: _, ...secret } = input;
        return {
          config: { destination: new URL(input.endpoint).hostname },
          secret,
        };
      }
      case 'telegram': {
        const chat = await this.links.find(owner, input.code);
        if (!chat) throw new DeliveryError('not_configured');
        return {
          config: { destination: chat.name, chatId: chat.id },
          secret: {},
        };
      }
      case 'email':
        return {
          config: { destination: input.address, address: input.address },
          secret: {},
        };
      case 'discord':
        return {
          config: { destination: 'discord.com' },
          secret: { url: input.url },
        };
      case 'webhook':
        return {
          config: { destination: new URL(input.url).host },
          secret: { url: input.url, signingSecret: newSigningSecret() },
        };
    }
  }
}
