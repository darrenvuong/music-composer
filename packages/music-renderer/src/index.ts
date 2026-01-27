// Font loading
export {
  loadMusicFonts,
  areMusicFontsLoaded,
  type MusicFontAssets,
} from './fonts/loadFonts';

// Components
export { ScoreView, MeasureView } from './components';

// Hooks
export { useVexFlowRenderer, useCursor, getCursorXFraction } from './hooks';
export type {
  RenderMeasureOptions,
  UseVexFlowRendererResult,
  CursorState,
  CursorActions,
  NotePlacementEvent,
} from './hooks';

// Conversion utilities
export * from './utils';

// Re-export types for convenience
export type {
  Composition,
  Measure,
  MeasureElement,
  Note,
  Rest,
  Chord,
  Tuplet,
  Duration,
  TimeSignature,
  KeySignature,
  Pitch,
  Accidental,
  NoteElement,
} from 'types';
