/**
 * Duration representation as a fraction (numerator/denominator).
 * JSON-serializable - no class instances.
 *
 * Examples:
 * - Whole note: { numerator: 1, denominator: 1 }
 * - Half note: { numerator: 1, denominator: 2 }
 * - Quarter note: { numerator: 1, denominator: 4 }
 * - Dotted quarter: { numerator: 3, denominator: 8 }
 */
export interface Duration {
  numerator: number;
  denominator: number;
}

/**
 * Tuplet ratio specifying how many notes fit in the space of how many.
 *
 * Examples:
 * - Triplet: { actual: 3, normal: 2 } - 3 notes in space of 2
 * - Quintuplet: { actual: 5, normal: 4 } - 5 notes in space of 4
 * - Duplet: { actual: 2, normal: 3 } - 2 notes in space of 3
 */
export interface TupletRatio {
  actual: number;
  normal: number;
}

// Forward declaration - NoteElement is defined in note.ts
// This import will be added when note.ts is created
import type { NoteElement } from './note';

/**
 * Tuplet container that groups notes played in a modified time ratio.
 * Uses discriminant 'type' property for union discrimination.
 */
export interface Tuplet {
  type: 'tuplet';
  id: string;
  ratio: TupletRatio;
  elements: NoteElement[];
  bracket?: boolean;
}
