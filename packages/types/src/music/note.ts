import type { Duration } from './duration';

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
export type Accidental =
  | 'sharp'
  | 'flat'
  | 'natural'
  | 'double-sharp'
  | 'double-flat';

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
}

/**
 * A single pitched note.
 * Uses discriminant 'type' property for union discrimination.
 */
export interface Note extends BaseNoteElement {
  type: 'note';
  pitch: Pitch;
  accidental?: Accidental;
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
  notes: Array<{
    pitch: Pitch;
    accidental?: Accidental;
  }>;
}

/**
 * Discriminated union of all note-like elements.
 * Use switch(element.type) for exhaustive type narrowing.
 */
export type NoteElement = Note | Rest | Chord;
