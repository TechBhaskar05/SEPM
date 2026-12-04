import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.js'],
    passWithNoTests: true,
    testTimeout: 90000,
    hookTimeout: 90000,
    env: {
      RATE_LIMIT_WRITE_MAX: '100000',
      RATE_LIMIT_AUTH_MAX: '100000',
      RATE_LIMIT_AI_MAX: '100000',
      PRISMA_TRANSACTION_TIMEOUT_MS: '60000',
    },
  },
});
