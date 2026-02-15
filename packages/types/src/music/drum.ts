/**
 * A single drum sound within a kit.
 */
export interface DrumSound {
  /** Unique identifier within the kit */
  id: string;
  /** Display name (e.g., "Kick", "Snare", "Hi-Hat") */
  name: string;
  /** MIDI note number for playback (GM drum map: 35-81) */
  midiNote: number;
  /** Short label for grid display (e.g., "K", "S", "HH") */
  shortLabel: string;
}

/**
 * A drum kit is a collection of drum sounds.
 */
export interface DrumKit {
  /** Unique identifier */
  id: string;
  /** Display name (e.g., "Acoustic Kit", "808") */
  name: string;
  /** Category for filtering */
  category: 'acoustic' | 'electronic' | 'world' | 'custom';
  /** Ordered list of sounds (determines grid row order) */
  sounds: DrumSound[];
}

/** Valid steps per bar values */
export type StepsPerBar = 8 | 16 | 32;

/**
 * A drum pattern is a grid of hits for a step sequencer.
 *
 * Structure: Map of soundId -> Map of stepIndex -> velocity
 * - stepIndex is 0-based across all bars
 * - velocity is 0 (off) or 1-127 (hit volume)
 */
export interface DrumPattern {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** Steps per bar (subdivision) */
  stepsPerBar: StepsPerBar;
  /** Number of bars in the pattern */
  bars: number;
  /** Grid data: soundId -> stepIndex -> velocity (0 = off) */
  grid: Record<string, Record<number, number>>;
  /** ID of the drum kit used */
  kitId: string;
  /** Whether the pattern loops during playback (default: true) */
  loop?: boolean;
  /** Number of times to repeat when looping (default: 8) */
  loopCount?: number;
}
