import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { sendGuarded } from '@core/http';
import { checkReply } from '../delivery-error';
import { clip, type OutgoingMessage } from '../message';
import type { SendContext } from '../transport.types';

const secretSchema = z.object({ url: z.string() });

@Injectable()
export class DiscordTransport {
  async send(message: OutgoingMessage, context: SendContext): Promise<void> {
    const { url } = secretSchema.parse(context.secret);
    checkReply(
      await sendGuarded({
        url,
        timeoutMs: context.timeoutMs,
        internalHosts: context.internalHosts,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          allowed_mentions: { parse: [] },
          embeds: [
            {
              title: clip(message.title, 256),
              description: clip(message.body, 2000),
              url: message.link || undefined,
              timestamp: message.at.toISOString(),
            },
          ],
        }),
      }),
    );
  }
}
