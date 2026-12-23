import { loadEnv } from './env';

export interface AuthConfig {
  auth: {
    publicOrigin: string;
    publicApiUrl: string;
    secureCookies: boolean;
    devBypass: boolean;
    rpId: string;
    rpName: string;
    throttleLimit: number;
  };
}

export default (): AuthConfig => {
  const env = loadEnv();
  return {
    auth: {
      publicOrigin: env.PUBLIC_ORIGIN,
      publicApiUrl: env.PUBLIC_API_URL,
      secureCookies: env.PUBLIC_ORIGIN.startsWith('https://'),
      devBypass: env.AUTH_DEV_BYPASS,
      rpId: env.AUTH_RP_ID,
      rpName: env.AUTH_RP_NAME,
      throttleLimit: env.AUTH_THROTTLE_LIMIT,
    },
  };
};
