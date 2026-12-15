import { loadEnv } from './env';

export interface RedisConfig {
  redis: {
    url: string;
  };
}

export default (): RedisConfig => ({
  redis: { url: loadEnv().REDIS_URL },
});
