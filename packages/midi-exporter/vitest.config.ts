import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.bench.ts'],
    benchmark: {
      include: ['src/**/*.bench.ts'],
    },
    pool: 'threads',
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      'types': new URL('../../packages/types/src', import.meta.url).pathname,
      'music-engine/pitchUtils': new URL('../../packages/music-engine/src/pitchUtils', import.meta.url).pathname,
      'music-engine/duration': new URL('../../packages/music-engine/src/duration', import.meta.url).pathname,
      'music-engine/velocityCurve': new URL('../../packages/music-engine/src/velocityCurve', import.meta.url).pathname,
      'music-engine/musicTheory': new URL('../../packages/music-engine/src/musicTheory', import.meta.url).pathname,
      'music-engine': new URL('../../packages/music-engine/src', import.meta.url).pathname,
    },
  },
});
