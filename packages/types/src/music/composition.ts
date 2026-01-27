import type { Track } from './track';
import type { TimeSignature, KeySignature } from './signature';

/**
 * Root composition type representing a complete musical piece.
 *
 * Hierarchy: Composition -> Track -> Part -> Voice -> Measure -> MeasureElement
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
  /** ISO timestamp of creation */
  createdAt: string;
  /** ISO timestamp of last modification */
  updatedAt: string;
}
