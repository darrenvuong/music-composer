// Duration utilities
export * from './duration';

// Validation
export * from './validation';

// Factory functions
export * from './factories';

// State management
export * from './store';

// Hooks
export { useAutosave } from './hooks/useAutosave';
export type { AutosaveCallbacks } from './hooks/useAutosave';

// Re-export types for convenience
export type {
  Duration,
  Note,
  Rest,
  Chord,
  Tuplet,
  Measure,
  Voice,
  Part,
  Track,
  Composition,
  Pitch,
  Accidental,
  TimeSignature,
  KeySignature,
  TupletRatio,
  NoteElement,
  MeasureElement,
} from 'types';
