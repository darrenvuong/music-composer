/**
 * Extract metadata from parsed MIDI data
 */

import type { ParsedMIDI, MetaData } from './types';

/**
 * Extract metadata from parsed MIDI file
 *
 * Provides sensible defaults:
 * - Tempo: 120 BPM (standard default)
 * - Time signature: 4/4 (most common)
 * - Key signature: undefined (only included if explicitly in file)
 *
 * @param parsedMidi - The parsed MIDI data
 * @returns MetaData object with tempo, time signature, and key signature
 */
export function extractMeta(parsedMidi: ParsedMIDI): MetaData {
  // Get tempo (default to 120 BPM if not specified)
  let tempo = 120;
  if (parsedMidi.tempos.length > 0) {
    // Use the first tempo event (most common case)
    tempo = parsedMidi.tempos[0].bpm;
  }

  // Get time signature (default to 4/4 if not specified)
  let timeSignatureNumerator = 4;
  let timeSignatureDenominator = 4;
  if (parsedMidi.timeSignatures.length > 0) {
    // Use the first time signature (most common case)
    const ts = parsedMidi.timeSignatures[0];
    timeSignatureNumerator = ts.numerator;
    timeSignatureDenominator = ts.denominator;
  }

  // Return metadata
  return {
    tempo,
    timeSignatureNumerator,
    timeSignatureDenominator,
    keySignature: parsedMidi.keySignature,
  };
}
