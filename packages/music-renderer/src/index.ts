// Font loading
export {
  loadMusicFonts,
  areMusicFontsLoaded,
  type MusicFontAssets,
} from './fonts/loadFonts';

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
