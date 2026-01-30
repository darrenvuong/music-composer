import type { Duration } from './duration';
import type { Dynamic } from './note';

/**
 * Position in the composition measured in beats from the start.
 * Uses Duration for sub-beat precision (e.g., beat 2.5 = { numerator: 5, denominator: 2 })
 */
export interface BeatPosition {
  /** Measure number (0-indexed) */
  measure: number;
  /** Beat within measure as a fraction */
  beat: Duration;
}

/**
 * Pedal types for piano expression.
 */
export type PedalType = 'sustain' | 'sostenuto' | 'soft';

/**
 * A pedal marking indicating when to press/release a pedal.
 * Rendered as "Ped." and "*" or bracket lines.
 */
export interface PedalEvent {
  type: 'pedal';
  /** Which pedal */
  pedalType: PedalType;
  /** When pedal is pressed (absolute beat position from start) */
  startBeat: number;
  /** When pedal is released */
  endBeat: number;
}

/**
 * Tempo change types.
 */
export type TempoChangeType =
  | 'immediate'     // Instant tempo change
  | 'ritardando'    // Gradual slowdown (rit.)
  | 'accelerando'   // Gradual speedup (accel.)
  | 'fermata';      // Pause/hold

/**
 * A tempo change event.
 */
export interface TempoEvent {
  type: 'tempo';
  /** Type of tempo change */
  changeType: TempoChangeType;
  /** Beat position where this takes effect */
  beat: number;
  /** Target tempo in BPM (for immediate) or end tempo (for gradual) */
  tempo?: number;
  /** Duration in beats for gradual changes */
  duration?: number;
}

/**
 * Hairpin/expression direction.
 */
export type HairpinDirection = 'crescendo' | 'diminuendo';

/**
 * A hairpin marking for gradual dynamic changes.
 * Rendered as opening/closing wedge lines.
 */
export interface HairpinEvent {
  type: 'hairpin';
  /** Direction of dynamic change */
  direction: HairpinDirection;
  /** Starting beat position */
  startBeat: number;
  /** Ending beat position */
  endBeat: number;
  /** Optional target dynamic at end */
  targetDynamic?: Dynamic;
}

/**
 * A time signature change event.
 * The initial time signature is stored in Composition.timeSignature.
 * This captures mid-piece changes.
 */
export interface TimeSignatureEvent {
  type: 'timeSignature';
  /** Beat position where this takes effect */
  beat: number;
  /** New numerator (beats per measure) */
  numerator: number;
  /** New denominator (beat unit) */
  denominator: number;
}

/**
 * Volume control type.
 */
export type VolumeType = 'volume' | 'expression';

/**
 * A volume/expression change event (CC7 volume, CC11 expression).
 * These control the overall gain level of playback.
 */
export interface VolumeEvent {
  type: 'volume';
  /** Type: 'volume' (CC7) or 'expression' (CC11) */
  volumeType: VolumeType;
  /** Beat position where this takes effect */
  beat: number;
  /** Value 0-1 (normalized from MIDI 0-127) */
  value: number;
}

/**
 * Union of all expression/control events.
 */
export type ExpressionEvent = PedalEvent | TempoEvent | HairpinEvent | TimeSignatureEvent | VolumeEvent;
