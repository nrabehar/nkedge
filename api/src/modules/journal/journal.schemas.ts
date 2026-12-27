import { z } from 'zod';

const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3,5}$/);
const priceSchema = z.number().positive().max(1e12);
const sizeSchema = z.number().positive().max(1e12);
const moneySchema = z.number().min(-1e12).max(1e12);
const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(20)
  .transform((tags) => [...new Set(tags)]);
const notesSchema = z.string().max(10_000);
const pastSchema = z.coerce
  .date()
  .refine((value) => value.getTime() <= Date.now() + 60_000, {
    message: 'must not be in the future',
  });
const sideSchema = z.enum(['long', 'short']);

export const idSchema = z.uuid();

export const createAccountSchema = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(['real', 'practice']),
  currency: currencySchema,
  startingBalance: z.number().min(0).max(1e12),
});
export type CreateAccount = z.infer<typeof createAccountSchema>;

export const updateAccountSchema = createAccountSchema
  .extend({ archived: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateAccount = z.infer<typeof updateAccountSchema>;

export const createExitSchema = z.object({
  at: pastSchema.optional(),
  price: priceSchema,
  size: sizeSchema.optional(),
  result: moneySchema.nullable().optional(),
});
export type CreateExit = z.infer<typeof createExitSchema>;

export const updateExitSchema = createExitSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateExit = z.infer<typeof updateExitSchema>;

const tradeFields = {
  size: sizeSchema,
  contractSize: sizeSchema,
  quoteCurrency: currencySchema,
  fixedRate: priceSchema.nullable(),
  entryAt: pastSchema,
  entryPrice: priceSchema,
  stop: priceSchema.nullable(),
  target: priceSchema.nullable(),
  fees: moneySchema,
  notes: notesSchema,
  tags: tagsSchema,
  follow: z.boolean(),
};

export const createTradeSchema = z
  .object({
    ...tradeFields,
    accountId: z.uuid(),
    instrumentId: z.uuid().optional(),
    symbol: z.string().trim().min(1).max(60).optional(),
    side: sideSchema,
    signalId: z.uuid().optional(),
    contractSize: tradeFields.contractSize.default(1),
    quoteCurrency: tradeFields.quoteCurrency.optional(),
    fixedRate: tradeFields.fixedRate.default(null),
    entryAt: tradeFields.entryAt.optional(),
    stop: tradeFields.stop.default(null),
    target: tradeFields.target.default(null),
    fees: tradeFields.fees.default(0),
    notes: tradeFields.notes.default(''),
    tags: tradeFields.tags.default([]),
    follow: tradeFields.follow.default(true),
    source: z.enum(['manual', 'chart']).default('manual'),
    exit: createExitSchema.omit({ size: true }).optional(),
  })
  .refine((value) => value.instrumentId ?? value.symbol, {
    message: 'instrumentId or symbol is required',
  });
export type CreateTrade = z.infer<typeof createTradeSchema>;

export const updateTradeSchema = z
  .object({ ...tradeFields, initialStop: priceSchema.nullable() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateTrade = z.infer<typeof updateTradeSchema>;

export const positionsQuerySchema = z.object({
  account: z.uuid().optional(),
  instrument: z.uuid().optional(),
});
export type PositionsQuery = z.infer<typeof positionsQuerySchema>;

export const TRADE_SOURCES = ['manual', 'signal', 'chart', 'import'] as const;

export const tradesQuerySchema = z.object({
  account: z.uuid().optional(),
  status: z.enum(['open', 'closed']).optional(),
  outcome: z.enum(['win', 'loss', 'unknown']).optional(),
  side: sideSchema.optional(),
  source: z.enum(TRADE_SOURCES).optional(),
  tag: z.string().max(40).optional(),
  symbol: z.string().max(60).optional(),
  q: z.string().trim().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
});
export type TradesQuery = z.infer<typeof tradesQuerySchema>;

export const resultsQuerySchema = z.object({
  account: z.uuid(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export type ResultsQuery = z.infer<typeof resultsQuerySchema>;

export const contextQuerySchema = z.object({
  account: z.uuid(),
  instrument: z.uuid().optional(),
  quote: currencySchema.optional(),
  dayStart: z.coerce.date(),
});
export type ContextQuery = z.infer<typeof contextQuerySchema>;

const importedTradeSchema = z
  .object({
    externalId: z.string().trim().min(1).max(120).optional(),
    symbol: z.string().trim().min(1).max(60),
    side: sideSchema,
    size: sizeSchema,
    contractSize: sizeSchema.default(1),
    entryAt: pastSchema,
    entryPrice: priceSchema,
    stop: priceSchema.nullable().default(null),
    target: priceSchema.nullable().default(null),
    exitAt: pastSchema.optional(),
    exitPrice: priceSchema.optional(),
    profit: moneySchema.nullable().default(null),
    fees: moneySchema.default(0),
    notes: notesSchema.default(''),
    tags: tagsSchema.default([]),
  })
  .refine(
    (value) => (value.exitAt === undefined) === (value.exitPrice === undefined),
    { message: 'exitAt and exitPrice go together' },
  );
export type ImportedTrade = z.infer<typeof importedTradeSchema>;

export const importSchema = z.object({
  accountId: z.uuid(),
  dryRun: z.boolean().default(false),
  trades: z.array(importedTradeSchema).min(1).max(500),
});
export type ImportRequest = z.infer<typeof importSchema>;

const chartTradeSchema = z.object({
  externalId: z.string().min(1).max(120),
  instrumentId: z.uuid(),
  symbol: z.string().trim().min(1).max(60),
  side: sideSchema,
  size: sizeSchema,
  entryAt: pastSchema,
  entryPrice: priceSchema,
  stop: priceSchema.nullable().default(null),
  target: priceSchema.nullable().default(null),
  fees: moneySchema.default(0),
  exit: z
    .object({
      at: pastSchema,
      price: priceSchema,
      reason: z.enum(['manual', 'stop', 'target']),
      result: moneySchema,
    })
    .nullable()
    .default(null),
});
export type ChartTrade = z.infer<typeof chartTradeSchema>;

export const chartSyncSchema = z.object({
  currency: currencySchema,
  startingBalance: z.number().min(0).max(1e12),
  trades: z.array(chartTradeSchema).max(500),
});
export type ChartSync = z.infer<typeof chartSyncSchema>;
