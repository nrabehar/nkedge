import { z } from 'zod';

import {
  isCalendarResolution,
  resolutionSchema,
  resolutionSeconds,
} from '#/market-data';

const ALERT_KINDS = [
  'price',
  'move',
  'indicator',
  'signal',
  'release',
  'bias',
  'silence',
  'scan',
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

const PRICE_DIRECTIONS = ['crossing', 'up', 'down', 'above', 'below'] as const;

const priceSide = z.enum(['bid', 'ask', 'mid']).default('bid');
const paramValue = z.union([z.number(), z.boolean(), z.string(), z.null()]);

const MAX_SCRIPT_LENGTH = 60_000;
const CURRENCY = /^[A-Z0-9]{2,10}$/;

export const conditionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('price'),
    level: z.number().positive(),
    direction: z.enum(PRICE_DIRECTIONS),
    price: priceSide,
  }),
  z.object({
    kind: z.literal('move'),
    percent: z.number().min(0.01).max(1000),
    minutes: z.int().min(1).max(10_080),
    direction: z.enum(['up', 'down', 'either']),
    price: priceSide,
  }),
  z.object({
    kind: z.literal('indicator'),
    scriptId: z.string().min(1).max(200),
    scriptName: z.string().min(1).max(200),
    script: z.string().min(1).max(MAX_SCRIPT_LENGTH),
    libraries: z
      .record(z.string(), z.string().max(MAX_SCRIPT_LENGTH))
      .default({}),
    source: z.enum(['alerts', 'orders']),
    title: z.string().max(200).optional(),
    params: z.record(z.string(), paramValue).default({}),
    price: priceSide,
  }),
  z.object({
    kind: z.literal('signal'),
    events: z.enum(['new', 'closed', 'both']),
    side: z.enum(['any', 'long', 'short']).default('any'),
  }),
  z.object({
    kind: z.literal('release'),
    minutes: z.int().min(1).max(1440),
    minImportance: z.int().min(1).max(3),
    subjects: z.array(z.string().regex(CURRENCY)).max(50).default([]),
  }),
  z.object({
    kind: z.literal('bias'),
    turns: z.enum(['up', 'down', 'either']),
    strength: z.number().min(0.01).max(1),
  }),
  z.object({
    kind: z.literal('silence'),
    minutes: z.int().min(2).max(10_080),
  }),
  z.object({
    kind: z.literal('scan'),
    viewId: z.string().min(1).max(64),
    viewName: z.string().trim().min(1).max(60),
    change: z.enum(['joins', 'leaves', 'both']),
  }),
]);
export type AlertCondition = z.infer<typeof conditionSchema>;
export type ConditionOf<Kind extends AlertKind> = Extract<
  AlertCondition,
  { kind: Kind }
>;

export const TRIGGERS = ['once', 'perBar', 'perBarClose', 'always'] as const;
export type AlertTrigger = (typeof TRIGGERS)[number];

const NEEDS_MARKET: ReadonlySet<AlertKind> = new Set([
  'price',
  'move',
  'indicator',
  'bias',
]);

const BAR_KINDS: ReadonlySet<AlertKind> = new Set(['price', 'indicator']);

export interface AlertShape {
  condition: AlertCondition;
  instrumentId: string | null;
  resolution: string | null;
  trigger: AlertTrigger;
}

export const shapeProblem = (shape: AlertShape): string | undefined => {
  const { kind } = shape.condition;
  if (NEEDS_MARKET.has(kind) && !shape.instrumentId) return 'market_required';
  const perBar = shape.trigger === 'perBar' || shape.trigger === 'perBarClose';
  if (perBar && !BAR_KINDS.has(kind)) return 'trigger_not_possible';
  if ((perBar || kind === 'indicator') && !shape.resolution) {
    return 'interval_required';
  }
  if (kind === 'indicator' && shape.trigger === 'perBar') {
    return 'trigger_not_possible';
  }
  if (perBar || kind === 'indicator') {
    const code = shape.resolution ?? '';
    const seconds = resolutionSeconds(code);
    const smallest = shape.trigger === 'perBar' ? 1 : 60;
    if (
      seconds === undefined ||
      isCalendarResolution(code) ||
      seconds % smallest !== 0
    ) {
      return 'interval_not_possible';
    }
  }
  return undefined;
};

const alertFieldsSchema = z.object({
  name: z.string().trim().min(1).max(120),
  instrumentId: z.uuid().nullable(),
  resolution: resolutionSchema.nullable(),
  condition: conditionSchema,
  trigger: z.enum(TRIGGERS),
  message: z.string().trim().max(1000),
  urgent: z.boolean(),
  cooldownSeconds: z.int().min(0).max(604_800),
  expiresAt: z.coerce.date().nullable(),
  enabled: z.boolean(),
});

export const createAlertSchema = alertFieldsSchema.extend({
  instrumentId: alertFieldsSchema.shape.instrumentId.default(null),
  resolution: alertFieldsSchema.shape.resolution.default(null),
  trigger: alertFieldsSchema.shape.trigger.default('once'),
  message: alertFieldsSchema.shape.message.default(''),
  urgent: alertFieldsSchema.shape.urgent.default(false),
  cooldownSeconds: alertFieldsSchema.shape.cooldownSeconds.default(0),
  expiresAt: alertFieldsSchema.shape.expiresAt.default(null),
  enabled: alertFieldsSchema.shape.enabled.default(true),
});
export type CreateAlert = z.infer<typeof createAlertSchema>;

export const updateAlertSchema = alertFieldsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateAlert = z.infer<typeof updateAlertSchema>;
