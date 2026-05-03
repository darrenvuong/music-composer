import type { Track } from './track';
import type { TimeSignature, KeySignature } from './signature';
import type { PedalEvent, TempoEvent, HairpinEvent, TimeSignatureEvent, VolumeEvent } from './expression';
import type { Section, Arrangement } from './section';

/**
 * Root composition type representing a complete musical piece.
 *
 * Hierarchy: Composition -> Track -> Stave -> Voice -> Measure -> MeasureElement
 *
 * The schemaVersion field is CRITICAL for future data migrations.
 * Always increment when making breaking changes to the data model.
 */
export interface Composition {
  /** Schema version for data migrations. Start at 1. */
  schemaVersion: number;
  /** Unique composition identifier */
  id: string;
  /** Title of the composition */
  title: string;
  /** Optional composer name */
  composer?: string;
  /** Global time signature (tracks inherit unless overridden) */
  timeSignature: TimeSignature;
  /** Global key signature in concert pitch */
  keySignature: KeySignature;
  /** Tempo in beats per minute */
  tempo?: number;
  /** All tracks in the composition */
  tracks: Track[];
  /** Pedal events (sustain, soft, sostenuto) */
  pedalEvents?: PedalEvent[];
  /** Tempo change events (rit., accel., fermata) */
  tempoEvents?: TempoEvent[];
  /** Time signature change events (mid-piece changes) */
  timeSignatureEvents?: TimeSignatureEvent[];
  /** Volume/expression events (CC7, CC11) */
  volumeEvents?: VolumeEvent[];
  /** Hairpin events (crescendo, diminuendo) */
  hairpinEvents?: HairpinEvent[];

  /**
   * Named sections defining reusable song parts (e.g., Verse, Chorus, Bridge).
   * Sections specify content by referencing measure ranges.
   */
  sections?: Section[];
  /**
   * The arrangement defines how sections are positioned on a timeline.
   * This is the "big picture" view of song structure.
   */
  arrangement?: Arrangement;

  /** ISO timestamp of creation */
  createdAt: string;
  /** ISO timestamp of last modification */
  updatedAt: string;
}
