import { loadEnv } from './env';

export interface ThrottleConfig {
  throttle: {
    ttlMs: number;
    limit: number;
  };
}

export default (): ThrottleConfig => {
  const env = loadEnv();
  return {
    throttle: { ttlMs: env.THROTTLE_TTL_MS, limit: env.THROTTLE_LIMIT },
  };
};
