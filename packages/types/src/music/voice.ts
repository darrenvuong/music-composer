import type { Measure } from './measure';

/**
 * A voice within a part - a single melodic line.
 *
 * Multiple voices allow for polyphonic music (e.g., soprano + alto in a choral part).
 */
export interface Voice {
  id: string;
  /** Optional voice name (e.g., "Soprano", "Alto") */
  name?: string;
  /** Measures in this voice */
  measures: Measure[];
}
