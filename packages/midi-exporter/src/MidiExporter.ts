/**
 * MIDI Exporter - Converts Composition to MIDI binary format
 *
 * Uses @tonejs/midi for MIDI file generation.
 * MIDI Type 1 format: Track 0 = meta events, Track 1+ = notes
 */

import type { Composition } from 'types';

/**
 * Convert a Composition to MIDI binary data.
 *
 * @param composition - The composition to export
 * @returns ArrayBuffer containing valid MIDI data
 */
export function compositionToMidi(_composition: Composition): ArrayBuffer {
  // TODO: Implement in GREEN phase
  throw new Error('Not implemented');
}

/**
 * Convert a Composition to a MIDI Blob for downloading.
 *
 * @param composition - The composition to export
 * @returns Blob with audio/midi MIME type
 */
export function compositionToMidiBlob(_composition: Composition): Blob {
  // TODO: Implement in GREEN phase
  throw new Error('Not implemented');
}
