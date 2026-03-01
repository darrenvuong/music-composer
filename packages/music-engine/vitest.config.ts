import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.bench.ts'],
    benchmark: {
      include: ['src/**/*.bench.ts'],
    },
  },
  resolve: {
    alias: {
      'types': new URL('../../packages/types/src', import.meta.url).pathname,
    },
  },
});
