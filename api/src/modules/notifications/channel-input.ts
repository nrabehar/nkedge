import { z } from 'zod';

const base64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);
const P256_POINT_BYTES = 65;
const AUTH_BYTES = 16;

const sized = (length: number) =>
  base64url.refine((text) => Buffer.from(text, 'base64url').length === length, {
    message: `expected ${length} bytes`,
  });

const httpsUrl = z.url({ protocol: /^https?$/ }).max(2000);

const DISCORD =
  /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+/;

export const pushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  p256dh: sized(P256_POINT_BYTES),
  auth: sized(AUTH_BYTES),
});

export const channelInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('push'), ...pushSubscriptionSchema.shape }),
  z.object({
    kind: z.literal('telegram'),
    code: z.string().regex(/^[A-Za-z0-9]{8,64}$/),
  }),
  z.object({ kind: z.literal('email'), address: z.email().max(320) }),
  z.object({
    kind: z.literal('discord'),
    url: z.string().trim().max(500).regex(DISCORD, 'not a Discord webhook'),
  }),
  z.object({ kind: z.literal('webhook'), url: httpsUrl }),
]);
export type ChannelInput = z.infer<typeof channelInputSchema>;

export const channelNameSchema = z.string().trim().min(1).max(100);

export const createChannelSchema = z.object({
  name: channelNameSchema,
  input: channelInputSchema,
  proof: z.uuid(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/)
    .optional(),
});
export type CreateChannel = z.infer<typeof createChannelSchema>;

export const updateChannelSchema = z
  .object({
    name: channelNameSchema.optional(),
    enabled: z.boolean().optional(),
    input: channelInputSchema.optional(),
    proof: z.uuid().optional(),
    code: createChannelSchema.shape.code,
  })
  .refine((value) => (value.input === undefined) === !value.proof, {
    message: 'a new address needs its test',
  });
export type UpdateChannel = z.infer<typeof updateChannelSchema>;

export const renewPushSchema = z.object({
  previous: z.string().max(2000),
  subscription: pushSubscriptionSchema,
});
export type RenewPush = z.infer<typeof renewPushSchema>;
