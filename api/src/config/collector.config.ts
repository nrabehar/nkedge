import { loadEnv } from './env';

const SECOND_MS = 1000;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export interface CollectorConfig {
  collector: {
    intervalMs: number;
    concurrency: number;
    chunksPerPass: number;
    lockTtlMs: number;
    consolidateIntervalMs: number;
    consolidateWindowMs: number;
    measureIntervalMs: number;
  };
}

export default (): CollectorConfig => {
  const env = loadEnv();
  return {
    collector: {
      intervalMs: env.COLLECTOR_INTERVAL_SECONDS * SECOND_MS,
      concurrency: env.COLLECTOR_CONCURRENCY,
      chunksPerPass: env.COLLECTOR_CHUNKS_PER_PASS,
      lockTtlMs: env.COLLECTOR_LOCK_TTL_SECONDS * SECOND_MS,
      consolidateIntervalMs: env.COLLECTOR_CONSOLIDATE_INTERVAL_HOURS * HOUR_MS,
      consolidateWindowMs: env.COLLECTOR_CONSOLIDATE_WINDOW_DAYS * DAY_MS,
      measureIntervalMs: env.COLLECTOR_MEASURE_INTERVAL_MINUTES * MINUTE_MS,
    },
  };
};
