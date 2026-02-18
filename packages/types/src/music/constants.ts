/**
 * Centralized music constants for the application.
 * Single source of truth for durations, signatures, dynamics, and chord theory.
 */
import type { Duration } from './duration';
import type { TimeSignature, KeySignature } from './signature';
import type { Dynamic } from './note';

// ============================================================================
// DURATION CONSTANTS
// ============================================================================

/**
 * Standard note duration values with display labels.
 * Used by duration pickers across web and mobile.
 */
export const DURATION_OPTIONS = [
  { label: 'Whole', symbol: '1', value: { numerator: 1, denominator: 1 } as Duration },
  { label: 'Half', symbol: '2', value: { numerator: 1, denominator: 2 } as Duration },
  { label: 'Quarter', symbol: '4', value: { numerator: 1, denominator: 4 } as Duration },
  { label: 'Eighth', symbol: '8', value: { numerator: 1, denominator: 8 } as Duration },
  { label: 'Sixteenth', symbol: '16', value: { numerator: 1, denominator: 16 } as Duration },
] as const;

/**
 * Default duration for new notes.
 */
export const DEFAULT_DURATION: Duration = { numerator: 1, denominator: 4 };

// ============================================================================
// TIME SIGNATURE CONSTANTS
// ============================================================================

/**
 * Common time signatures for the picker.
 */
export const TIME_SIGNATURE_OPTIONS: { label: string; value: TimeSignature }[] = [
  { label: '4/4', value: { numerator: 4, denominator: 4 } },
  { label: '3/4', value: { numerator: 3, denominator: 4 } },
  { label: '2/4', value: { numerator: 2, denominator: 4 } },
  { label: '6/8', value: { numerator: 6, denominator: 8 } },
  { label: '2/2', value: { numerator: 2, denominator: 2 } },
  { label: '3/8', value: { numerator: 3, denominator: 8 } },
];

/**
 * Default time signature.
 */
export const DEFAULT_TIME_SIGNATURE: TimeSignature = { numerator: 4, denominator: 4 };

// ============================================================================
// KEY SIGNATURE CONSTANTS
// ============================================================================

/**
 * Key signatures organized by circle of fifths.
 * Fifths value: positive = sharps, negative = flats, 0 = C major.
 */
export const KEY_SIGNATURE_OPTIONS: { label: string; fifths: number; mode: 'major' | 'minor' }[] = [
  // Natural
  { label: 'C major', fifths: 0, mode: 'major' },
  // Sharps
  { label: 'G major', fifths: 1, mode: 'major' },
  { label: 'D major', fifths: 2, mode: 'major' },
  { label: 'A major', fifths: 3, mode: 'major' },
  { label: 'E major', fifths: 4, mode: 'major' },
  { label: 'B major', fifths: 5, mode: 'major' },
  { label: 'F# major', fifths: 6, mode: 'major' },
  { label: 'C# major', fifths: 7, mode: 'major' },
  // Flats
  { label: 'F major', fifths: -1, mode: 'major' },
  { label: 'Bb major', fifths: -2, mode: 'major' },
  { label: 'Eb major', fifths: -3, mode: 'major' },
  { label: 'Ab major', fifths: -4, mode: 'major' },
  { label: 'Db major', fifths: -5, mode: 'major' },
  { label: 'Gb major', fifths: -6, mode: 'major' },
  { label: 'Cb major', fifths: -7, mode: 'major' },
];

/**
 * Map fifths value to short key label (e.g., -2 -> "Bb").
 */
export const FIFTHS_TO_KEY_LABEL: Record<number, string> = {
  '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab',
  '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C',
  '1': 'G', '2': 'D', '3': 'A', '4': 'E',
  '5': 'B', '6': 'F#', '7': 'C#',
};

/**
 * Default key signature.
 */
export const DEFAULT_KEY_SIGNATURE: KeySignature = { fifths: 0, mode: 'major' };

// ============================================================================
// DYNAMICS CONSTANTS
// ============================================================================

/**
 * Map dynamic markings to MIDI velocity (0-127).
 */
export const DYNAMIC_TO_VELOCITY: Record<Dynamic, number> = {
  ppp: 16,
  pp: 33,
  p: 49,
  mp: 64,
  mf: 80,
  f: 96,
  ff: 112,
  fff: 127,
};

/**
 * Default dynamic marking.
 */
export const DEFAULT_DYNAMIC: Dynamic = 'mf';

/**
 * Default tempo in BPM.
 */
export const DEFAULT_TEMPO = 120;

// ============================================================================
// CHORD CONSTANTS
// ============================================================================

/**
 * Chord type options.
 */
export type ChordType = 'none' | 'major' | 'minor' | 'dom7';

/**
 * Semitone intervals for each chord type (from root).
 */
export const CHORD_INTERVALS: Record<Exclude<ChordType, 'none'>, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  dom7: [0, 4, 7, 10],
};

/**
 * Chromatic scale note names.
 */
export const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/**
 * Map note step to semitone offset.
 */
export const STEP_TO_SEMITONE: Record<string, number> = {
  'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11,
};

// ============================================================================
// ARTICULATION CONSTANTS
// ============================================================================

/**
 * Articulation effect multipliers.
 */
export const ARTICULATION_EFFECTS = {
  staccato: { durationMultiplier: 0.5, velocityBoost: 0 },
  staccatissimo: { durationMultiplier: 0.25, velocityBoost: 0 },
  accent: { durationMultiplier: 1.0, velocityBoost: 20 },
  tenuto: { durationMultiplier: 1.0, velocityBoost: 5 },
  marcato: { durationMultiplier: 0.5, velocityBoost: 25 },
  fermata: { durationMultiplier: 1.5, velocityBoost: 0 },
} as const;
