import type { Stave } from './instrument';
import type { PedalEvent, VolumeEvent } from './expression';

/**
 * View mode for rendering a track in the UI.
 *
 * - 'notation': Traditional music notation (default) - best for melodic instruments
 * - 'piano-roll': MIDI-style grid view - horizontal bars showing pitch vs time, good for precise editing
 * - 'drum-grid': Step sequencer view - grid of cells for drum/percussion patterns
 */
export type ViewMode = 'notation' | 'piano-roll' | 'drum-grid';

/**
 * A track representing one instrument in the composition.
 */
export interface Track {
  id: string;
  /** Instrument name displayed in the UI */
  name: string;
  /** Instrument ID referencing InstrumentDefinition (defaults to 'piano') */
  instrumentId?: string;
  /** Override instrument's default transposition if needed */
  transposition?: number;

  /**
   * How to render this track in the UI.
   * Default is 'notation' (traditional music notation).
   */
  viewMode?: ViewMode;

  /** Staves for this track (e.g., treble + bass for piano) */
  staves: Stave[];

  // Per-track expression events (from MIDI import; global fallback on Composition)
  /** Pedal events specific to this track */
  pedalEvents?: PedalEvent[];
  /** Volume/expression events specific to this track */
  volumeEvents?: VolumeEvent[];

  // Playback controls (all optional with sensible defaults)
  /** Volume level (0-1, default 1) */
  volume?: number;
  /** Stereo pan position (-1 left to 1 right, default 0) */
  pan?: number;
  /** Whether this track is muted (default false) */
  muted?: boolean;
  /** Whether this track is soloed (default false) */
  solo?: boolean;
}
