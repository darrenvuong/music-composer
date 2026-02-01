import type { Part } from './part';
import type { Stave } from './instrument';

/**
 * A track representing one instrument in the composition.
 *
 * Tracks can use either the new staves-based structure (preferred)
 * or the legacy parts-based structure (for backward compatibility).
 */
export interface Track {
  id: string;
  /** Instrument name displayed in the UI */
  name: string;
  /** Instrument ID referencing InstrumentDefinition (defaults to 'piano') */
  instrumentId?: string;
  /** Override instrument's default transposition if needed */
  transposition?: number;

  // New stave-based structure (preferred)
  /** Staves for this track (e.g., treble + bass for piano) */
  staves?: Stave[];

  // Legacy structure (deprecated but supported for backward compatibility)
  /** @deprecated Use staves instead. Parts in this track. */
  parts: Part[];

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
