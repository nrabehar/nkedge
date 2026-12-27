import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { clip, escapeHtml, type OutgoingMessage } from '../message';
import { SendersService } from '../senders.service';
import { sendBotMessage } from '../telegram-bot';
import type { SendContext } from '../transport.types';

const configSchema = z.object({ chatId: z.string() });

const htmlOf = (message: OutgoingMessage): string =>
  [
    `<b>${escapeHtml(clip(message.title, 200))}</b>`,
    escapeHtml(clip(message.body, 2000)),
    message.link && `<a href="${escapeHtml(message.link)}">Open</a>`,
  ]
    .filter(Boolean)
    .join('\n');

@Injectable()
export class TelegramTransport {
  constructor(private readonly senders: SendersService) {}

  async send(message: OutgoingMessage, context: SendContext): Promise<void> {
    const { chatId } = configSchema.parse(context.config);
    const bot = await this.senders.telegram();
    await sendBotMessage(
      {
        ...bot,
        timeoutMs: context.timeoutMs,
        internalHosts: context.internalHosts,
      },
      chatId,
      htmlOf(message),
    );
  }
}
