import { z } from 'zod';

import { PERIODS, RANGE_PERIODS } from '../snapshot/snapshot.types';

const side = z.enum(['up', 'down']);

export const conditionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('change'),
    period: z.enum(PERIODS),
    side,
    percent: z.number().min(0).max(1000),
  }),
  z.strictObject({
    kind: z.literal('average'),
    days: z.union([z.literal(20), z.literal(50), z.literal(200)]),
    side: z.enum(['above', 'below']),
  }),
  z.strictObject({
    kind: z.literal('volatility'),
    level: z.enum(['calm', 'lively']),
  }),
  z.strictObject({
    kind: z.literal('extreme'),
    period: z.enum(RANGE_PERIODS),
    edge: z.enum(['high', 'low']),
  }),
  z.strictObject({ kind: z.literal('breakout'), side }),
  z.strictObject({
    kind: z.literal('trend'),
    resolution: z.string().min(2).max(8),
    side: z.enum(['up', 'down', 'flat']),
  }),
  z.strictObject({ kind: z.literal('agreement'), side }),
  z.strictObject({
    kind: z.literal('advice'),
    side,
    proven: z.boolean(),
  }),
  z.strictObject({ kind: z.literal('economy'), side }),
  z.strictObject({
    kind: z.literal('release'),
    hours: z.int().min(1).max(168),
    due: z.boolean(),
  }),
  z.strictObject({ kind: z.literal('stretched'), side }),
  z.strictObject({
    kind: z.literal('streak'),
    side,
    days: z.int().min(2).max(30),
  }),
  z.strictObject({
    kind: z.literal('level'),
    edge: z.enum(['floor', 'ceiling']),
    percent: z.number().min(0.01).max(20),
  }),
  z.strictObject({ kind: z.literal('open') }),
  z.strictObject({
    kind: z.literal('type'),
    types: z.array(z.string().min(1).max(60)).min(1).max(30),
  }),
]);
export type Condition = z.infer<typeof conditionSchema>;

export const MARKET_SORTS = [
  'name',
  'change',
  'volatility',
  'release',
] as const;

export const scanQuerySchema = z.strictObject({
  match: z.enum(['all', 'any']).default('all'),
  conditions: z.array(conditionSchema).max(12).default([]),
});
export type ScanQuery = z.infer<typeof scanQuerySchema>;

export const viewQuerySchema = scanQuerySchema.extend({
  period: z.enum(PERIODS).default('day'),
  sort: z.enum(MARKET_SORTS).default('name'),
  descending: z.boolean().default(false),
  layout: z.enum(['list', 'tiles']).default('list'),
});
export type ViewQuery = z.infer<typeof viewQuerySchema>;
