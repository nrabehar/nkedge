import { z } from 'zod';

import { channelInputSchema } from './channel-input';
import { NOTIFICATION_TYPES } from './notification-types';
import { botInputSchema, mailInputSchema } from './senders.service';

const PAGE = { most: 100, usual: 30 } as const;

const flag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const idSchema = z.uuid();

export const inboxQuerySchema = z.object({
  type: z.enum(NOTIFICATION_TYPES).optional(),
  alert: z.uuid().optional(),
  unread: flag.default(false),
  before: z.coerce.date().optional(),
  since: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(PAGE.most).default(PAGE.usual),
});
export type InboxQuery = z.infer<typeof inboxQuerySchema>;

export const readRequestSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(500).optional(),
  until: z.coerce.date().optional(),
  read: z.boolean().default(true),
});
export type ReadRequest = z.infer<typeof readRequestSchema>;

export const deliveriesQuerySchema = z.object({
  notification: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(PAGE.most).default(50),
});
export type DeliveriesQuery = z.infer<typeof deliveriesQuerySchema>;

export const testChannelSchema = z.object({ input: channelInputSchema });
export type TestChannel = z.infer<typeof testChannelSchema>;

export const saveMailSchema = z.object({
  input: mailInputSchema,
  proof: z.uuid(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
});
export type SaveMail = z.infer<typeof saveMailSchema>;

export const saveBotSchema = z.object({
  input: botInputSchema,
  username: z.string().min(1).max(100),
  proof: z.uuid(),
});
export type SaveBot = z.infer<typeof saveBotSchema>;

export const senderKindSchema = z.enum(['email', 'telegram']);
export type SenderKind = z.infer<typeof senderKindSchema>;
