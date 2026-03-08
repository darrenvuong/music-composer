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

  /** Sustain pedal events converted to start/end beats (all tracks merged, for backward compat) */
  pedalEvents: PedalEvent[];

  /** Per-track pedal events: MIDI trackIndex -> PedalEvent[] */
  pedalEventsByTrack: Map<number, PedalEvent[]>;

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

  // Info about tempo changes (now supported)
  if (parsed.tempos.length > 1) {
    const tempoChanges = parsed.tempos.slice(1).map(t => `${t.bpm.toFixed(0)} BPM at beat ${(t.ticks / parsed.ppq).toFixed(1)}`);
    // Log info but don't warn - tempo changes are now supported
    console.log(
      `MIDI has ${parsed.tempos.length} tempo events. Base: ${meta.tempo.toFixed(0)} BPM. ` +
      `Changes: ${tempoChanges.join(', ')}`
    );
  }

  // Info about time signature changes (now supported)
  if (parsed.timeSignatures.length > 1) {
    const timeSigChanges = parsed.timeSignatures.slice(1).map(ts =>
      `${ts.numerator}/${ts.denominator} at beat ${(ts.ticks / parsed.ppq).toFixed(1)}`
    );
    // Log info but don't warn - time signature changes are now supported
    console.log(
      `MIDI has ${parsed.timeSignatures.length} time signature events. Base: ${timeSignature.numerator}/${timeSignature.denominator}. ` +
      `Changes: ${timeSigChanges.join(', ')}`
    );
  }

  // Step 6: Dynamics mapping
  const dynamics = mapVelocityToDynamics(allNotes, parsed.ppq, config);

  // Step 7: Tie detection — drop individual low-confidence ties (likely repeated notes, not ties)
  const rawTies = detectTies(allNotes, config);
  const ties = rawTies.filter(t => t.confidence >= 0.9);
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

  // Step 9: Convert pedal events (per-track)
  const pedalEventsByTrack = convertPedalEventsByTrack(parsed.pedalEvents, parsed.ppq);
  // Merge all per-track events into a single flat array for backward compat
  const pedalEvents: PedalEvent[] = [];
  for (const events of pedalEventsByTrack.values()) {
    pedalEvents.push(...events);
  }
  pedalEvents.sort((a, b) => a.startBeat - b.startBeat);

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
    pedalEventsByTrack,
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
 * Convert raw MIDI pedal events to PedalEvent[] per track.
 * Groups events by trackIndex first, then pairs pedal down/up within each
 * track independently. This prevents cross-track pedal contamination.
 */
function convertPedalEventsByTrack(
  rawEvents: ParsedMIDI['pedalEvents'],
  ppq: number
): Map<number, PedalEvent[]> {
  // Group raw events by trackIndex
  const eventsByTrack = new Map<number, ParsedMIDI['pedalEvents']>();
  for (const event of rawEvents) {
    const trackIdx = event.trackIndex;
    if (!eventsByTrack.has(trackIdx)) {
      eventsByTrack.set(trackIdx, []);
    }
    eventsByTrack.get(trackIdx)!.push(event);
  }

  const result = new Map<number, PedalEvent[]>();

  for (const [trackIdx, trackEvents] of eventsByTrack) {
    // Sort by ticks within this track
    const sorted = [...trackEvents].sort((a, b) => a.ticks - b.ticks);
    const pedalEvents: PedalEvent[] = [];

    // Track pedal down state for each pedal type
    const pedalDownBeat: Record<'sustain' | 'sostenuto' | 'soft', number | null> = {
      sustain: null,
      sostenuto: null,
      soft: null,
    };

    for (const event of sorted) {
      const beat = event.ticks / ppq;
      const pedalType = event.pedalType;

      if (event.isDown && pedalDownBeat[pedalType] === null) {
        pedalDownBeat[pedalType] = beat;
      } else if (!event.isDown && pedalDownBeat[pedalType] !== null) {
        pedalEvents.push({
          type: 'pedal',
          pedalType,
          startBeat: pedalDownBeat[pedalType]!,
          endBeat: beat,
        });
        pedalDownBeat[pedalType] = null;
      }
    }

    // Handle pedals still down at end of track
    const lastEventTicks = sorted.length > 0 ? sorted[sorted.length - 1].ticks : 0;
    for (const pedalType of ['sustain', 'sostenuto', 'soft'] as const) {
      if (pedalDownBeat[pedalType] !== null) {
        pedalEvents.push({
          type: 'pedal',
          pedalType,
          startBeat: pedalDownBeat[pedalType]!,
          endBeat: lastEventTicks / ppq + 4,
        });
      }
    }

    result.set(trackIdx, pedalEvents);
  }

  return result;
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
