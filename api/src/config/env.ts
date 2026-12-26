import { z } from 'zod';

import { parseMasterKeys } from './master-keys';

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const unsetWhenBlank = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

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
  SIGNALS_INTERVAL_SECONDS: z.coerce.number().positive().default(5),
  SIGNALS_LOCK_TTL_SECONDS: z.coerce.number().min(5).default(30),
  MACRO_TICK_SECONDS: z.coerce.number().positive().default(1),
  MACRO_CONCURRENCY: z.coerce.number().int().positive().default(4),
  MACRO_LOCK_TTL_SECONDS: z.coerce.number().min(5).default(30),
  PUBLIC_ORIGIN: unsetWhenBlank(z.url().optional()),
  PUBLIC_API_URL: unsetWhenBlank(z.url().optional()),
  AUTH_DEV_BYPASS: unsetWhenBlank(booleanString.optional()),
  AUTH_RP_ID: unsetWhenBlank(z.string().trim().min(1).optional()),
  AUTH_RP_NAME: z.string().trim().min(1).default('NkEdge'),
  AUTH_THROTTLE_LIMIT: z.coerce.number().int().positive().default(20),
});

const DEV_ORIGIN = 'http://localhost:8090';

const withAuthDefaults = (env: z.infer<typeof envSchema>) => {
  const production = env.NODE_ENV === 'production';
  const origin = env.PUBLIC_ORIGIN ?? (production ? undefined : DEV_ORIGIN);
  if (!origin) {
    throw new Error('PUBLIC_ORIGIN is required in production');
  }
  const devBypass = env.AUTH_DEV_BYPASS ?? env.NODE_ENV === 'development';
  if (devBypass && env.NODE_ENV !== 'development') {
    throw new Error(
      'AUTH_DEV_BYPASS can only be enabled when NODE_ENV=development',
    );
  }
  const publicOrigin = new URL(origin).origin;
  return {
    ...env,
    PUBLIC_ORIGIN: publicOrigin,
    PUBLIC_API_URL: (env.PUBLIC_API_URL ?? `${publicOrigin}/api`).replace(
      /\/$/,
      '',
    ),
    AUTH_DEV_BYPASS: devBypass,
    AUTH_RP_ID: env.AUTH_RP_ID ?? new URL(publicOrigin).hostname,
  };
};

export type Env = ReturnType<typeof withAuthDefaults>;

let cached: Env | undefined;

export const loadEnv = (): Env => {
  if (cached) return cached;
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  cached = withAuthDefaults(result.data);
  return cached;
};
