export const NOTIFICATION_TYPES = [
  'price',
  'indicator',
  'signal',
  'release',
  'bias',
  'scan',
  'data',
  'system',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CHANNEL_KINDS = [
  'push',
  'telegram',
  'email',
  'discord',
  'webhook',
] as const;

export type ChannelKind = (typeof CHANNEL_KINDS)[number];

export const DELIVERY_STATUSES = [
  'pending',
  'sending',
  'sent',
  'failed',
  'skipped',
] as const;

export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];
