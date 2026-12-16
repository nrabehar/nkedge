import { loadEnv } from './env';

export interface AdminConfig {
  admin: {
    token: string | undefined;
  };
}

export default (): AdminConfig => ({
  admin: { token: loadEnv().ADMIN_TOKEN },
});
