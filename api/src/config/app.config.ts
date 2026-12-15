import { type Env, loadEnv } from './env';

export interface AppConfig {
  app: {
    env: Env['NODE_ENV'];
    isProduction: boolean;
    host: string;
    port: number;
    corsOrigins: string[];
    trustProxy: boolean;
    swaggerEnabled: boolean;
  };
}

export default (): AppConfig => {
  const env = loadEnv();
  return {
    app: {
      env: env.NODE_ENV,
      isProduction: env.NODE_ENV === 'production',
      host: env.HOST,
      port: env.PORT,
      corsOrigins: env.CORS_ORIGINS,
      trustProxy: env.TRUST_PROXY,
      swaggerEnabled: env.SWAGGER_ENABLED,
    },
  };
};
