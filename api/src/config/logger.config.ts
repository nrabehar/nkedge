import { type Env, loadEnv } from './env';

export interface LoggerConfig {
  logger: {
    level: Env['LOG_LEVEL'];
  };
}

export default (): LoggerConfig => ({
  logger: { level: loadEnv().LOG_LEVEL },
});
