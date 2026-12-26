import { loadEnv } from './env';

const SECOND_MS = 1000;

export interface SignalsConfig {
  signals: {
    intervalMs: number;
    lockTtlMs: number;
  };
}

export default (): SignalsConfig => {
  const env = loadEnv();
  return {
    signals: {
      intervalMs: env.SIGNALS_INTERVAL_SECONDS * SECOND_MS,
      lockTtlMs: env.SIGNALS_LOCK_TTL_SECONDS * SECOND_MS,
    },
  };
};
