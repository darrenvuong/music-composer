import type { NoteElement } from './note';
import type { Tuplet } from './duration';
import type { TimeSignature } from './signature';

/**
 * Union of all elements that can appear in a measure.
 */
export type MeasureElement = NoteElement | Tuplet;

/**
 * A single measure (bar) containing musical elements.
 */
export interface Measure {
  id: string;
  /** 1-indexed measure number */
  number: number;
  /** Notes, rests, chords, and tuplets in this measure */
  elements: MeasureElement[];
  /** Optional time signature override for mid-piece changes */
  timeSignature?: TimeSignature;
}
