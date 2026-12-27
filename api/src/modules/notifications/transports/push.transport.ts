import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { sendGuarded } from '@core/http';
import { ConfigService } from '$config/config.service';
import { checkReply } from '../delivery-error';
import { clip, type OutgoingMessage } from '../message';
import { PushIdentityService } from '../push-identity.service';
import type { SendContext } from '../transport.types';
import { encryptPush, pushAuthorization } from '../web-push';

const secretSchema = z.object({
  endpoint: z.string(),
  p256dh: z.string(),
  auth: z.string(),
});

const FALLBACK_CONTACT = 'mailto:notifications@example.com';

@Injectable()
export class PushTransport {
  constructor(
    private readonly identities: PushIdentityService,
    private readonly config: ConfigService,
  ) {}

  async send(message: OutgoingMessage, context: SendContext): Promise<void> {
    const target = secretSchema.parse(context.secret);
    const identity = await this.identities.current();
    const origin = this.config.auth.publicOrigin;
    const reply = await sendGuarded({
      url: target.endpoint,
      timeoutMs: context.timeoutMs,
      internalHosts: context.internalHosts,
      headers: {
        authorization: pushAuthorization(
          identity,
          target.endpoint,
          origin.startsWith('https:') ? origin : FALLBACK_CONTACT,
          new Date(),
        ),
        'content-type': 'application/octet-stream',
        'content-encoding': 'aes128gcm',
        ttl: String(context.usefulSeconds),
        urgency: 'high',
        topic: message.id.replaceAll('-', '').slice(-32),
      },
      body: encryptPush(
        JSON.stringify({
          title: clip(message.title, 200),
          body: clip(message.body, 800),
          url: message.link,
          tag: message.id,
          urgent: message.urgent,
          at: message.at.getTime(),
        }),
        target,
      ),
    });
    checkReply(reply);
  }
}
