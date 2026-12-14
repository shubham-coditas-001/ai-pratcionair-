import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: { NODE_ENV: 'test' },
    setupFiles: ['tests/helpers/setup.ts'],
    fileParallelism: false, // integration tests share one test database
    testTimeout: 20000,
    coverage: { include: ['src/**'], exclude: ['src/server.ts'] },
  },
});
