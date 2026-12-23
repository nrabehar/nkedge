import { z } from 'zod';

import { parseMasterKeys } from '../core/vault/vault.crypto';

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  FEED_ALLOWED_HOSTS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean),
    ),
  FUNDAMENTALS_URL: z.string().default(''),
  FUNDAMENTALS_DATASETS: z
    .string()
    .default('earnings,dividends,splits,financial')
    .transform((value) =>
      value
        .split(',')
        .map((name) => name.trim().toLowerCase())
        .filter(Boolean),
    ),
  FEED_MAX_BYTES: z.coerce.number().int().positive().default(1_000_000),
  FEED_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  FEED_CACHE_SECONDS: z.coerce.number().int().min(0).default(60),
  TRUST_PROXY: booleanString.default(false),
  SWAGGER_ENABLED: booleanString.default(false),
  DATABASE_URL: z.url(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  REDIS_URL: z.url(),
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  VAULT_MASTER_KEYS: z.string().default('').transform(parseMasterKeys),
  COLLECTOR_INTERVAL_SECONDS: z.coerce.number().positive().default(60),
  COLLECTOR_CONCURRENCY: z.coerce.number().int().positive().default(4),
  COLLECTOR_CHUNKS_PER_PASS: z.coerce.number().int().positive().default(2),
  COLLECTOR_LOCK_TTL_SECONDS: z.coerce.number().min(5).default(30),
  COLLECTOR_CONSOLIDATE_INTERVAL_HOURS: z.coerce.number().positive().default(6),
  COLLECTOR_CONSOLIDATE_WINDOW_DAYS: z.coerce.number().positive().default(3),
  COLLECTOR_MEASURE_INTERVAL_MINUTES: z.coerce.number().positive().default(10),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export const loadEnv = (): Env => {
  if (cached) return cached;
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  cached = result.data;
  return cached;
};
