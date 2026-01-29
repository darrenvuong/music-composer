/**
 * Transcription pipeline orchestrator.
 *
 * Combines all extractors to provide a single entry point for MIDI transcription.
 */

import { parseMidiFile } from './parser';
import { extractMeta } from './metaExtractor';
import { detectKeyFromNotes, type InferredKey } from './keyDetector';
import { mapVelocityToDynamics, type DynamicMarking } from './dynamicsMapper';
import { detectTies, type TieInfo } from './tieDetector';
import { detectTuplets, type TupletInfo } from './tupletDetector';
import type { ParsedMIDI, MIDINote, MetaData, TranscriptionConfig, KeySignature } from './types';
import { DEFAULT_CONFIG } from './types';
import type { KeySignature as CoreKeySignature, TimeSignature, PedalEvent } from 'types';

export interface TranscriptionResult {
  /** Original parsed MIDI data */
  parsed: ParsedMIDI;

  /** Extracted metadata */
  meta: MetaData;

  /** Inferred key signature (if not in meta events) */
  inferredKey: InferredKey;

  /** Final key signature in core format (meta event or inferred) */
  keySignature: CoreKeySignature | undefined;

  /** Time signature from meta data */
  timeSignature: TimeSignature;

  /** Dynamic markings derived from velocities */
  dynamics: DynamicMarking[];

  /** Detected ties between notes */
  ties: TieInfo[];

  /** Detected tuplets */
  tuplets: TupletInfo[];

  /** Sustain pedal events converted to start/end beats */
  pedalEvents: PedalEvent[];

  /** Overall confidence scores */
  confidence: {
    keySignature: number;
    ties: number;
    tuplets: number;
  };

  /** Warnings for user review */
  warnings: string[];
}

/**
 * Convert MIDI transcriber KeySignature to core types KeySignature
 */
function convertKeySignature(ks: KeySignature | undefined): CoreKeySignature | undefined {
  if (!ks) return undefined;
  return {
    fifths: ks.sharpsFlats,
    mode: ks.scale,
  };
}

/**
 * Full MIDI transcription pipeline.
 *
 * Runs all extractors and returns comprehensive transcription result.
 */
export function transcribeMidi(
  buffer: ArrayBuffer | Uint8Array,
  config: TranscriptionConfig = DEFAULT_CONFIG
): TranscriptionResult {
  const warnings: string[] = [];

  // Step 1: Parse MIDI file
  const parsed = parseMidiFile(buffer);

  // Step 2: Extract meta events
  const meta = extractMeta(parsed);

  // Step 3: Get all notes (already flat in ParsedMIDI)
  const allNotes: MIDINote[] = parsed.notes;

  // Step 4: Key signature detection
  let inferredKey: InferredKey;
  let keySignature: CoreKeySignature | undefined;

  // Check if meta key signature is valid (has defined key name)
  // @tonejs/midi may return key sig with undefined key after round-trip
  if (meta.keySignature && meta.keySignature.key) {
    // Use meta event key signature
    keySignature = convertKeySignature(meta.keySignature);
    inferredKey = {
      keySignature,
      confidence: 1.0,
      method: 'meta-event',
    };
  } else {
    // Infer from pitch distribution
    inferredKey = detectKeyFromNotes(allNotes);
    keySignature = inferredKey.keySignature;

    if (inferredKey.confidence < 0.7) {
      warnings.push(
        `Key signature inferred with low confidence (${(inferredKey.confidence * 100).toFixed(0)}%). ` +
        `Consider verifying: ${keySignatureToString(keySignature)}`
      );
    }
  }

  // Step 5: Time signature from meta
  const timeSignature: TimeSignature = {
    numerator: meta.timeSignatureNumerator,
    denominator: meta.timeSignatureDenominator,
  };

  // Step 6: Dynamics mapping
  const dynamics = mapVelocityToDynamics(allNotes, config);

  // Step 7: Tie detection
  const ties = detectTies(allNotes, config);
  const avgTieConfidence = ties.length > 0
    ? ties.reduce((sum, t) => sum + t.confidence, 0) / ties.length
    : 1.0;

  if (ties.length > 0 && avgTieConfidence < 0.8) {
    warnings.push(
      `${ties.length} potential ties detected with average confidence ${(avgTieConfidence * 100).toFixed(0)}%. ` +
      `Review tie markings.`
    );
  }

  // Step 8: Tuplet detection
  const tuplets = detectTuplets(allNotes, parsed.ppq, config);
  const avgTupletConfidence = tuplets.length > 0
    ? tuplets.reduce((sum, t) => sum + t.confidence, 0) / tuplets.length
    : 1.0;

  if (tuplets.length > 0 && avgTupletConfidence < 0.8) {
    warnings.push(
      `${tuplets.length} potential tuplets detected with average confidence ${(avgTupletConfidence * 100).toFixed(0)}%. ` +
      `Review tuplet rhythms.`
    );
  }

  // Step 9: Convert pedal events
  const pedalEvents = convertPedalEvents(parsed.pedalEvents, parsed.ppq);

  return {
    parsed,
    meta,
    inferredKey,
    keySignature,
    timeSignature,
    dynamics,
    ties,
    tuplets,
    pedalEvents,
    confidence: {
      keySignature: inferredKey.confidence,
      ties: avgTieConfidence,
      tuplets: avgTupletConfidence,
    },
    warnings,
  };
}

/**
 * Transcribe MIDI from base64-encoded string.
 */
export function transcribeMidiFromBase64(
  base64: string,
  config: TranscriptionConfig = DEFAULT_CONFIG
): TranscriptionResult {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return transcribeMidi(bytes.buffer, config);
}

/**
 * Convert raw MIDI pedal events to PedalEvent[] with start/end beats.
 * Pairs pedal down events with their corresponding pedal up events.
 */
function convertPedalEvents(rawEvents: ParsedMIDI['pedalEvents'], ppq: number): PedalEvent[] {
  const pedalEvents: PedalEvent[] = [];
  let pedalDownBeat: number | null = null;

  for (const event of rawEvents) {
    const beat = event.ticks / ppq;

    if (event.isDown && pedalDownBeat === null) {
      // Pedal pressed
      pedalDownBeat = beat;
    } else if (!event.isDown && pedalDownBeat !== null) {
      // Pedal released - create event
      pedalEvents.push({
        type: 'pedal',
        pedalType: 'sustain',
        startBeat: pedalDownBeat,
        endBeat: beat,
      });
      pedalDownBeat = null;
    }
  }

  // Handle case where pedal is still down at end of file
  if (pedalDownBeat !== null && rawEvents.length > 0) {
    const lastEvent = rawEvents[rawEvents.length - 1];
    pedalEvents.push({
      type: 'pedal',
      pedalType: 'sustain',
      startBeat: pedalDownBeat,
      endBeat: lastEvent.ticks / ppq + 4, // Extend 4 beats past last event
    });
  }

  return pedalEvents;
}

function keySignatureToString(key: CoreKeySignature | undefined): string {
  if (!key) return 'Unknown';

  const keyNames: Record<number, string> = {
    [-7]: 'Cb', [-6]: 'Gb', [-5]: 'Db', [-4]: 'Ab', [-3]: 'Eb', [-2]: 'Bb', [-1]: 'F',
    [0]: 'C', [1]: 'G', [2]: 'D', [3]: 'A', [4]: 'E', [5]: 'B', [6]: 'F#', [7]: 'C#',
  };

  const keyName = keyNames[key.fifths] || 'Unknown';
  return `${keyName} ${key.mode}`;
}

/**
 * Summarize transcription result for display.
 */
export function summarizeTranscription(result: TranscriptionResult): string {
  const lines = [
    `Tempo: ${result.meta.tempo} BPM`,
    `Time Signature: ${result.timeSignature.numerator}/${result.timeSignature.denominator}`,
    `Key Signature: ${keySignatureToString(result.keySignature)} (confidence: ${(result.confidence.keySignature * 100).toFixed(0)}%)`,
    `Notes: ${result.parsed.notes.length}`,
    `Dynamics: ${result.dynamics.length} markings`,
    `Ties: ${result.ties.length} detected`,
    `Tuplets: ${result.tuplets.length} detected`,
    `Pedal: ${result.pedalEvents.length} sustain events`,
  ];

  if (result.warnings.length > 0) {
    lines.push('', 'Warnings:');
    result.warnings.forEach(w => lines.push(`  - ${w}`));
  }

  return lines.join('\n');
}
