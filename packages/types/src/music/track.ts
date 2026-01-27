import type { Part } from './part';

/**
 * A track representing one instrument in the composition.
 *
 * Tracks contain parts, which contain voices, which contain measures.
 */
export interface Track {
  id: string;
  /** Instrument name displayed in the UI */
  name: string;
  /** Optional MIDI instrument ID for playback */
  instrumentId?: string;
  /** Transposition in semitones (e.g., -2 for Bb clarinet) */
  transposition?: number;
  /** Parts in this track (usually 1, but 2 for piano) */
  parts: Part[];
}
