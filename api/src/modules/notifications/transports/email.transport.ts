import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { sendMail } from '../mail-server';
import { clip, escapeHtml, plainText, type OutgoingMessage } from '../message';
import { SendersService } from '../senders.service';
import type { SendContext } from '../transport.types';

const configSchema = z.object({ address: z.string() });

const htmlOf = (message: OutgoingMessage): string =>
  [
    `<h2 style="margin:0 0 8px">${escapeHtml(message.title)}</h2>`,
    `<p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(message.body)}</p>`,
    message.link && `<p><a href="${escapeHtml(message.link)}">Open</a></p>`,
  ]
    .filter(Boolean)
    .join('');

@Injectable()
export class EmailTransport {
  constructor(private readonly senders: SendersService) {}

  async send(message: OutgoingMessage, context: SendContext): Promise<void> {
    const { address } = configSchema.parse(context.config);
    const access = await this.senders.mail();
    await sendMail(
      {
        ...access,
        timeoutMs: context.timeoutMs,
        internalHosts: context.internalHosts,
      },
      {
        to: address,
        subject: clip(message.title.replace(/\s+/g, ' '), 200),
        text: plainText(message),
        html: htmlOf(message),
        messageId: `<${message.id}@${access.server.from.split('@')[1] ?? 'localhost'}>`,
      },
    );
  }
}
