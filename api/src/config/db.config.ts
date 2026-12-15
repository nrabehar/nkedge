import { loadEnv } from './env';

export interface DbConfig {
  db: {
    url: string;
    poolMax: number;
  };
}

export default (): DbConfig => {
  const env = loadEnv();
  return {
    db: {
      url: env.DATABASE_URL,
      poolMax: env.DATABASE_POOL_MAX,
    },
  };
};
