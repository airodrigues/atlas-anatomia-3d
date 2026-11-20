import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/pipeline/**/*.test.ts', 'tests/engine/**/*.test.ts', 'tests/content/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
  },
});
