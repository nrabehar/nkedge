import { loadEnv } from './env';

export interface FeedConfig {
  feed: {
    allowedHosts: string[];
    maxBytes: number;
    timeoutMs: number;
    cacheSeconds: number;
    fundamentalsUrl: string;
    datasets: string[];
  };
}

export default (): FeedConfig => {
  const env = loadEnv();
  return {
    feed: {
      allowedHosts: env.FEED_ALLOWED_HOSTS,
      maxBytes: env.FEED_MAX_BYTES,
      timeoutMs: env.FEED_TIMEOUT_MS,
      cacheSeconds: env.FEED_CACHE_SECONDS,
      fundamentalsUrl: env.FUNDAMENTALS_URL,
      datasets: env.FUNDAMENTALS_DATASETS,
    },
  };
};
