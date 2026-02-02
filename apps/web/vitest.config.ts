import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    server: {
      deps: {
        // Force all packages to use the same React instance
        inline: [/@testing-library\/react/],
      },
    },
  },
  resolve: {
    // Prefer .web.ts extensions for platform-specific imports
    extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js'],
    alias: {
      'music-engine': path.resolve(__dirname, '../../packages/music-engine/src'),
      'types': path.resolve(__dirname, '../../packages/types/src'),
      'audio-bridge': path.resolve(__dirname, '../../packages/audio-bridge/src'),
      // Use web-specific UI exports (excludes React Native components)
      'ui': path.resolve(__dirname, '../../packages/ui/src/web.ts'),
      // Force single React instance across all packages (fixes testing-library conflicts)
      'react': path.resolve(__dirname, '../../node_modules/react'),
      'react-dom': path.resolve(__dirname, '../../node_modules/react-dom'),
    },
    // Dedupe React to prevent multiple instances
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    exclude: ['react-native', '@react-native-async-storage/async-storage'],
  },
});
