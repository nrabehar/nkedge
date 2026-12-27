import { z } from 'zod';

import { parseJsonText, sendGuarded } from '@core/http';
import { checkReply, DeliveryError } from './delivery-error';

export const TELEGRAM_API = 'https://api.telegram.org';

export interface BotAccess {
  apiUrl: string;
  token: string;
  timeoutMs: number;
  internalHosts: readonly string[];
}

const replySchema = z.object({ ok: z.literal(true), result: z.unknown() });
const waitSchema = z.object({
  parameters: z.object({ retry_after: z.number() }),
});
const botSchema = z.object({ username: z.string() });
const updatesSchema = z.array(
  z.object({
    update_id: z.number(),
    message: z
      .object({
        date: z.number(),
        text: z.string().optional(),
        chat: z.object({
          id: z.number(),
          title: z.string().optional(),
          first_name: z.string().optional(),
          username: z.string().optional(),
        }),
      })
      .optional(),
  }),
);

export type BotUpdate = z.infer<typeof updatesSchema>[number];

const call = async (
  access: BotAccess,
  method: string,
  body: object,
): Promise<unknown> => {
  const reply = await sendGuarded({
    url: `${access.apiUrl.replace(/\/$/, '')}/bot${access.token}/${method}`,
    timeoutMs: access.timeoutMs,
    internalHosts: access.internalHosts,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const answer = parseJsonText(reply.text);
  if (reply.status === 429) {
    const wait = waitSchema.safeParse(answer);
    throw new DeliveryError(
      'rate_limited',
      wait.success
        ? wait.data.parameters.retry_after * 1000
        : reply.retryAfterMs,
    );
  }
  if (reply.status === 404) throw new DeliveryError('unauthorized');
  checkReply(reply);
  const parsed = replySchema.safeParse(answer);
  if (!parsed.success) throw new DeliveryError('refused');
  return parsed.data.result;
};

export const botUsername = async (access: BotAccess): Promise<string> => {
  const parsed = botSchema.safeParse(await call(access, 'getMe', {}));
  if (!parsed.success) throw new DeliveryError('refused');
  return parsed.data.username;
};

export const botUpdates = async (
  access: BotAccess,
  offset?: number,
): Promise<BotUpdate[]> => {
  const parsed = updatesSchema.safeParse(
    await call(access, 'getUpdates', {
      ...(offset === undefined ? {} : { offset }),
      allowed_updates: ['message'],
    }),
  );
  return parsed.success ? parsed.data : [];
};

export const sendBotMessage = async (
  access: BotAccess,
  chatId: string,
  html: string,
): Promise<void> => {
  await call(access, 'sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
  });
};

export const chatForCode = (
  updates: readonly BotUpdate[],
  code: string,
): { id: string; name: string } | undefined => {
  for (const { message } of updates.toReversed()) {
    if (message?.text?.trim().split(/\s+/).at(-1) !== code) continue;
    const { id, title, first_name: first, username } = message.chat;
    return { id: String(id), name: title ?? first ?? username ?? String(id) };
  }
  return undefined;
};
