import type { Voice } from './voice';

/**
 * A part within a track - typically one staff or system.
 *
 * Piano typically has 2 parts (treble and bass clef).
 * Most instruments have 1 part.
 */
export interface Part {
  id: string;
  /** Optional part name (e.g., "Piano - Right Hand") */
  name?: string;
  /** Voices in this part (usually 1, but 2+ for polyphonic parts) */
  voices: Voice[];
}
