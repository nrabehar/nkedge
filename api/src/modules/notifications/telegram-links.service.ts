import { randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { z } from 'zod';

import { REDIS_CLIENT } from '@core/redis';
import { DeliveryError } from './delivery-error';
import { SendersService } from './senders.service';
import { botUpdates, chatForCode } from './telegram-bot';

const KEY = 'nkedge:notifications:telegram:';
const LIFE_SECONDS = 1800;
const STALE_SECONDS = 1800;

const linkSchema = z.object({
  owner: z.string(),
  chat: z.object({ id: z.string(), name: z.string() }).nullable(),
});

export interface TelegramChat {
  id: string;
  name: string;
}

export interface TelegramLink {
  code: string;
  url: string;
  bot: string;
}

@Injectable()
export class TelegramLinks {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly senders: SendersService,
  ) {}

  async start(owner: string): Promise<TelegramLink> {
    const { username } = await this.senders.telegram();
    const code = randomBytes(16).toString('hex');
    await this.save(code, { owner, chat: null });
    return {
      code,
      bot: username,
      url: `https://t.me/${username}?start=${code}`,
    };
  }

  async find(owner: string, code: string): Promise<TelegramChat | null> {
    const text = await this.redis.get(`${KEY}${code}`);
    const link = text ? linkSchema.parse(JSON.parse(text)) : undefined;
    if (link?.owner !== owner) throw new DeliveryError('gone');
    if (link.chat) return link.chat;
    const bot = await this.senders.telegram();
    const access = { ...bot, ...(await this.senders.limits()) };
    const updates = await botUpdates(access);
    const chat = chatForCode(updates, code);
    if (chat) await this.save(code, { owner, chat });
    const cutoff = Date.now() / 1000 - STALE_SECONDS;
    const stale = updates.findLast(
      (update) => (update.message?.date ?? 0) < cutoff,
    );
    if (stale) await botUpdates(access, stale.update_id + 1);
    return chat ?? null;
  }

  private async save(
    code: string,
    link: z.infer<typeof linkSchema>,
  ): Promise<void> {
    await this.redis.set(
      `${KEY}${code}`,
      JSON.stringify(link),
      'EX',
      LIFE_SECONDS,
    );
  }
}
