// Duration utilities
export * from './duration';

// Validation
export * from './validation';

// Factory functions
export * from './factories';

// State management
export * from './store';

// Constants
export * from './constants';

// Music theory utilities
export * from './musicTheory';

// Pitch manipulation utilities
export * from './pitchUtils';

// Track utilities
export * from './trackUtils';

// Instrument registry
export * from './instruments';

// Drum kits and pattern utilities
export * from './drums';

// Section management utilities
export * from './sections';

// Piano roll conversion utilities
export * from './pianoRoll';

// Clipboard utilities
export * from './clipboard';

// Velocity curve utilities
export { applyVelocityCurve } from './velocityCurve';
export type { VelocityCurve } from './velocityCurve';

// Sound effects registry
export {
  SOUND_EFFECTS,
  SOUND_EFFECT_CATEGORIES,
  getSoundEffect,
  getSoundEffectsByCategory,
  getAllSoundEffects,
  searchSoundEffects,
} from './soundEffects';
export type { SoundEffectDefinition, SoundEffectCategory } from './soundEffects';

// Logger utility
export * from './logger';

// Beat calculation utilities
export { getElementBeatPosition } from './utilities/beatCalculation';

// Duration conversion utilities (ms <-> Duration, quantization)
export { msToDuration, durationToMs, quantizeDuration } from './utilities/durationUtils';

// Composition utilities (pure functions extracted from useCompositionActions)
export {
  applyArticulations,
  applyHairpinVelocity,
  buildBeatToTimeConverter,
  getEditingTarget,
} from './compositionUtils';

// Hooks
export { useAutosave } from './hooks/useAutosave';
export type { AutosaveCallbacks } from './hooks/useAutosave';
export { useCompositionActions } from './hooks/useCompositionActions';
export { useScheduledNotes } from './hooks/useScheduledNotes';
export { useNotationEditor } from './hooks/useNotationEditor';
export type { NotationEditorState } from './hooks/useNotationEditor';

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
