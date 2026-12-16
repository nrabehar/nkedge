import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const path = (relative: string): string =>
  fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '#': path('./src/modules'),
      '@common': path('./src/common'),
      '@core': path('./src/core'),
      $config: path('./src/config'),
      $prisma: path('./src/generated/prisma'),
      '@': path('./src'),
    },
  },
  test: { include: ['src/**/*.test.ts'] },
});
