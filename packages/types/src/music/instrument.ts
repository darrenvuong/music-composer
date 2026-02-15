import type { Voice } from './voice';

/**
 * Types of clefs used in music notation.
 */
export type ClefType = 'treble' | 'bass' | 'alto' | 'tenor' | 'percussion';

/**
 * Instrument family categories for grouping and filtering.
 */
export type InstrumentFamily =
  | 'woodwind'
  | 'brass'
  | 'strings'
  | 'percussion'
  | 'keyboard'
  | 'voice'
  | 'plucked';

/**
 * Complete definition of an instrument with all metadata needed for
 * notation rendering, transposition, and audio playback.
 */
export interface InstrumentDefinition {
  /** Unique identifier for the instrument */
  id: string;
  /** Full display name (e.g., "Clarinet in Bb") */
  name: string;
  /** Abbreviated name for score labels (e.g., "Cl.") */
  nameShort: string;
  /** Instrument family for grouping */
  family: InstrumentFamily;
  /** Default clefs for this instrument (e.g., ['treble', 'bass'] for piano) */
  defaultClefs: ClefType[];
  /** Transposition in semitones (0 = concert pitch, 2 = Bb instruments) */
  transposition: number;
  /** Written range using note names like "C3", "G5" */
  writtenRange: { low: string; high: string };
  /** Sounding range (written range adjusted by transposition) */
  soundingRange: { low: string; high: string };
  /** ID for loading audio samples in audio-bridge */
  soundfontId: string;
  /** Which soundfont library to use for audio loading */
  soundfontLibrary?: 'vcsl' | 'gm';
  /** Optional icon identifier for UI display */
  iconName?: string;
  /**
   * Per-stave pitch ranges for click input clamping.
   * Array index corresponds to stave index (0 = first stave, 1 = second, etc.).
   * If omitted, the full written range is used for all staves.
   * Uses note name strings like "C4", "G3".
   */
  staveRanges?: { low: string; high: string }[];
}

/**
 * A stave (staff) within a track, representing a single staff line
 * with its own clef and voices.
 *
 * Tracks can have multiple staves (e.g., piano has treble and bass staves).
 */
export interface Stave {
  /** Unique identifier */
  id: string;
  /** Clef for this stave */
  clef: ClefType;
  /** Voices on this stave */
  voices: Voice[];
}
