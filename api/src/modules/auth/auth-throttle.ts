import { Throttle } from '@nestjs/throttler';

import { loadEnv } from '$config/env';

const MINUTE_MS = 60_000;

export const AuthThrottle = () =>
  Throttle({
    default: { limit: () => loadEnv().AUTH_THROTTLE_LIMIT, ttl: MINUTE_MS },
  });
