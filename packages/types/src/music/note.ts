import type { Duration } from './duration';

/**
 * Dynamic markings indicating loudness level.
 */
export type Dynamic = 'ppp' | 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff' | 'fff';

/**
 * Articulation types for note expression.
 */
export type ArticulationType =
  | 'staccato' | 'staccatissimo' | 'accent'
  | 'tenuto' | 'marcato' | 'fermata';

/**
 * Musical pitch with step, octave, and optional alteration.
 * Uses circle of fifths convention for alterations.
 */
export interface Pitch {
  step: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  octave: number;
  /** Chromatic alteration: -2 (double flat) to +2 (double sharp) */
  alter?: -2 | -1 | 0 | 1 | 2;
}

/**
 * Accidental display types for notation rendering.
 */
export type Accidental = 'sharp' | 'flat' | 'natural' | 'double-sharp' | 'double-flat';

/**
 * Base properties shared by all note-like elements (notes, rests, chords).
 */
interface BaseNoteElement {
  id: string;
  duration: Duration;
  /** True if this element starts a tie to the next element */
  tieStart?: boolean;
  /** True if this element ends a tie from the previous element */
  tieEnd?: boolean;
  /** MIDI velocity 0-127 for per-note loudness */
  velocity?: number;
  /** Visual dynamic marking, typically placed only where dynamics change */
  dynamic?: Dynamic;
  /** Articulation markings (stacking allowed) */
  articulations?: ArticulationType[];
  /** Absolute start time in beats from composition start (for MIDI timing preservation) */
  startBeat?: number;
  /** Original MIDI duration in ticks (for playback fidelity, PPQ-dependent) */
  durationTicks?: number;
  /** PPQ (pulses per quarter note) for interpreting durationTicks */
  ppq?: number;
}

/**
 * A grace note - small ornamental note preceding a main note.
 * Grace notes don't count toward measure duration.
 */
export interface GraceNote {
  /** Pitch of the grace note */
  pitch: Pitch;
  /** Optional accidental display */
  accidental?: Accidental;
  /** If true, renders with slash (acciaccatura - crushed note) */
  slash?: boolean;
  /**
   * Optional duration for appoggiatura.
   * Defaults to eighth note if not specified.
   * Only affects visual rendering, not playback timing.
   */
  duration?: Duration;
}

/**
 * A single pitched note.
 * Uses discriminant 'type' property for union discrimination.
 */
export interface Note extends BaseNoteElement {
  type: 'note';
  pitch: Pitch;
  accidental?: Accidental;
  /** Optional grace notes preceding this note */
  graceNotes?: GraceNote[];
}

/**
 * A rest (silence) with duration.
 * Uses discriminant 'type' property for union discrimination.
 */
export interface Rest extends BaseNoteElement {
  type: 'rest';
}

/**
 * A chord - multiple notes sounding together with shared duration.
 * Uses discriminant 'type' property for union discrimination.
 */
export interface Chord extends BaseNoteElement {
  type: 'chord';
  notes: { pitch: Pitch; accidental?: Accidental }[];
}

/**
 * Discriminated union of all note-like elements.
 * Use switch(element.type) for exhaustive type narrowing.
 */
export type NoteElement = Note | Rest | Chord;
