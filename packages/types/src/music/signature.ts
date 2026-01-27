/**
 * Time signature specifying beats per measure and beat unit.
 *
 * Examples:
 * - Common time (4/4): { numerator: 4, denominator: 4 }
 * - Waltz (3/4): { numerator: 3, denominator: 4 }
 * - Compound time (6/8): { numerator: 6, denominator: 8 }
 */
export interface TimeSignature {
  /** Number of beats per measure */
  numerator: number;
  /** Beat unit (4 = quarter note, 8 = eighth note, etc.) */
  denominator: number;
}

/**
 * Key signature using circle of fifths representation.
 *
 * fifths values:
 * - -7: C-flat major / A-flat minor
 * - -1: F major / D minor
 * -  0: C major / A minor
 * - +1: G major / E minor
 * - +7: C-sharp major / A-sharp minor
 */
export interface KeySignature {
  /** Circle of fifths position: -7 to +7 */
  fifths: number;
  /** Scale mode */
  mode: 'major' | 'minor';
}
