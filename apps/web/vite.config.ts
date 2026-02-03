import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Prefer .web.ts extensions for platform-specific imports
    extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js'],
    alias: {
      'types': path.resolve(__dirname, '../../packages/types/src'),
      'music-engine': path.resolve(__dirname, '../../packages/music-engine/src'),
      'audio-bridge': path.resolve(__dirname, '../../packages/audio-bridge/src'),
      // Use web-specific UI exports (excludes React Native components)
      'ui': path.resolve(__dirname, '../../packages/ui/src/web.ts'),
      // Force single React instance across all packages (hoisted to monorepo root)
      'react': path.resolve(__dirname, '../../node_modules/react'),
      'react-dom': path.resolve(__dirname, '../../node_modules/react-dom'),
    },
    // Dedupe React to prevent multiple instances
    dedupe: ['react', 'react-dom', 'zustand'],
  },
  optimizeDeps: {
    include: ['vexflow', 'soundfont-player', 'react', 'react-dom', 'zustand'],
    exclude: ['react-native', '@react-native-async-storage/async-storage'],
  },
})
