import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { sendGuarded } from '@core/http';
import { checkReply } from '../delivery-error';
import type { OutgoingMessage } from '../message';
import type { SendContext } from '../transport.types';
import { signWebhook } from './webhook-signature';

const secretSchema = z.object({ url: z.string(), signingSecret: z.string() });

@Injectable()
export class WebhookTransport {
  async send(message: OutgoingMessage, context: SendContext): Promise<void> {
    const { url, signingSecret } = secretSchema.parse(context.secret);
    const seconds = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({
      type: message.type,
      timestamp: message.at.toISOString(),
      data: {
        id: message.id,
        title: message.title,
        body: message.body,
        link: message.link,
        urgent: message.urgent,
      },
    });
    checkReply(
      await sendGuarded({
        url,
        body,
        timeoutMs: context.timeoutMs,
        internalHosts: context.internalHosts,
        headers: {
          'content-type': 'application/json',
          'webhook-id': message.id,
          'webhook-timestamp': String(seconds),
          'webhook-signature': signWebhook(
            signingSecret,
            message.id,
            seconds,
            body,
          ),
        },
      }),
    );
  }
}
