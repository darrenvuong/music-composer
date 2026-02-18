/**
 * Web-specific exports from UI package.
 * These components use CSS and are NOT compatible with React Native.
 * Also re-exports the shared uiStore (no RN dependency).
 */
export { ChordPalette, type ChordType } from './components/notation/ChordPalette';
export { ArticulationPalette } from './components/notation/ArticulationPalette';
export { DynamicsPalette } from './components/notation/DynamicsPalette';
export { HairpinPalette } from './components/notation/HairpinPalette';
export { DebugPanel } from './components/notation/DebugPanel';

// Shared store (platform-independent, no React Native deps)
export * from './store/uiStore';
