import { loadEnv } from './env';

const SECOND_MS = 1000;

export interface MacroConfig {
  macro: {
    tickMs: number;
    concurrency: number;
    lockTtlMs: number;
  };
}

export default (): MacroConfig => {
  const env = loadEnv();
  return {
    macro: {
      tickMs: env.MACRO_TICK_SECONDS * SECOND_MS,
      concurrency: env.MACRO_CONCURRENCY,
      lockTtlMs: env.MACRO_LOCK_TTL_SECONDS * SECOND_MS,
    },
  };
};
