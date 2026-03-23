/**
 * Stereo positioning for backend audio export.
 *
 * Matches the frontend's pitch-based panning algorithm: low notes pan
 * slightly left, high notes pan slightly right.
 *
 * Provides both a static average pan (legacy) and a time-varying pan
 * envelope that tracks pitch changes throughout the piece.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

import type { Composition } from 'types';
import { pitchToMidi } from 'music-engine/pitchUtils';
import { durationToBeats } from 'music-engine/duration';

import {
  STEREO_PAN_RANGE,
  PIANO_NOTE_LOW,
  PIANO_NOTE_HIGH,
} from './audioConfig';
import { parseWav } from './wavParser';

const execAsync = promisify(exec);

/** A single point in a time-varying stereo pan envelope. */
export interface PanEnvelopePoint {
  timeSeconds: number;
  pan: number;
}

/**
 * Compute a duration-weighted average stereo pan position for a track.
 *
 * Walks every note/chord in the track, converts pitches to MIDI numbers,
 * weights by rhythmic duration (in beats), and maps the resulting average
 * MIDI pitch to the [-STEREO_PAN_RANGE, +STEREO_PAN_RANGE] range.
 *
 * Low notes pan left (negative), high notes pan right (positive).
 * Returns 0 (centered) if the track contains no pitched material.
 */
export function computeTrackAveragePan(
  track: Composition['tracks'][0],
  timeSignature: { numerator: number; denominator: number },
  tempo: number,
): number {
  const voiceSources =
    track.staves && track.staves.length > 0
      ? track.staves.flatMap((stave) => stave.voices)
      : track.parts?.flatMap((part) => part.voices) ?? [];

  let totalWeightedMidi = 0;
  let totalWeight = 0;

  for (const voice of voiceSources) {
    for (const measure of voice.measures) {
      for (const element of measure.elements) {
        processElement(element);
      }
    }
  }

  if (totalWeight === 0) {
    return 0;
  }

  const avgMidi = totalWeightedMidi / totalWeight;
  const normalized =
    (avgMidi - PIANO_NOTE_LOW) / (PIANO_NOTE_HIGH - PIANO_NOTE_LOW);
  return (normalized * 2 - 1) * STEREO_PAN_RANGE;

  function processElement(
    element: Composition['tracks'][0]['parts'][0]['voices'][0]['measures'][0]['elements'][0],
  ): void {
    if (element.type === 'note') {
      const midi = pitchToMidi(element.pitch);
      const weight = durationToBeats(element.duration);
      totalWeightedMidi += midi * weight;
      totalWeight += weight;
    } else if (element.type === 'chord') {
      const midiValues = element.notes.map((n) => pitchToMidi(n.pitch));
      const avgChordMidi =
        midiValues.reduce((sum, m) => sum + m, 0) / midiValues.length;
      const weight = durationToBeats(element.duration);
      totalWeightedMidi += avgChordMidi * weight;
      totalWeight += weight;
    } else if (element.type === 'tuplet') {
      for (const inner of element.elements) {
        processElement(inner);
      }
    }
    // rests are skipped
  }
}

/**
 * Apply stereo panning to a WAV buffer using ffmpeg's stereotools filter.
 *
 * @param wavBuffer - Input WAV file contents as a Buffer
 * @param pan - Pan position in [-1, 1] (negative = left, positive = right)
 * @returns The panned WAV buffer
 */
export async function applyStereoPanToWav(
  wavBuffer: Buffer,
  pan: number,
): Promise<Buffer> {
  if (Math.abs(pan) < 0.001) {
    return wavBuffer;
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stereopan-'));
  const inputPath = path.join(tempDir, 'input.wav');
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    await fs.writeFile(inputPath, wavBuffer);

    await execAsync(
      `ffmpeg -y -i "${inputPath}" -af "stereotools=mpan=${pan.toFixed(4)}" "${outputPath}"`,
      { timeout: 120000 },
    );

    return await fs.readFile(outputPath);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * Convert a MIDI note number to a pan position in [-STEREO_PAN_RANGE, +STEREO_PAN_RANGE].
 */
function midiToPan(midi: number): number {
  const normalized = (midi - PIANO_NOTE_LOW) / (PIANO_NOTE_HIGH - PIANO_NOTE_LOW);
  return (normalized * 2 - 1) * STEREO_PAN_RANGE;
}

/**
 * Compute a time-varying stereo pan envelope for a track.
 *
 * At each note/chord onset, computes the pan position from the average
 * MIDI pitch of all notes starting at that moment. This gives dynamic
 * stereo movement that follows the melody, matching the frontend's
 * per-note panning behavior.
 *
 * @returns Sorted array of pan envelope points (timeSeconds, pan)
 */
export function computeTimePanEnvelope(
  track: Composition['tracks'][0],
  timeSignature: { numerator: number; denominator: number },
  tempo: number,
): PanEnvelopePoint[] {
  const voiceSources =
    track.staves && track.staves.length > 0
      ? track.staves.flatMap((stave) => stave.voices)
      : track.parts?.flatMap((part) => part.voices) ?? [];

  // Collect all note onsets with their MIDI pitches and beat positions
  interface NoteOnset {
    beatPosition: number;
    midiValues: number[];
  }

  // Map from beat position to aggregated MIDI values at that onset
  const onsetMap = new Map<number, number[]>();

  const beatsPerMeasure = (timeSignature.numerator / timeSignature.denominator) * 4;

  for (const voice of voiceSources) {
    for (let measureIdx = 0; measureIdx < voice.measures.length; measureIdx++) {
      const measure = voice.measures[measureIdx];
      let beatInMeasure = 0;

      for (const element of measure.elements) {
        collectOnsets(element, measureIdx * beatsPerMeasure + beatInMeasure);
        beatInMeasure += getElementBeats(element);
      }
    }
  }

  if (onsetMap.size === 0) {
    return [];
  }

  // Convert to sorted envelope points
  const envelope: PanEnvelopePoint[] = [];
  const sortedBeats = Array.from(onsetMap.keys()).sort((a, b) => a - b);

  for (const beat of sortedBeats) {
    const midiValues = onsetMap.get(beat)!;
    const avgMidi = midiValues.reduce((sum, m) => sum + m, 0) / midiValues.length;
    const pan = midiToPan(avgMidi);
    const timeSeconds = beat * 60 / tempo;
    envelope.push({ timeSeconds, pan });
  }

  return envelope;

  function collectOnsets(
    element: Composition['tracks'][0]['parts'][0]['voices'][0]['measures'][0]['elements'][0],
    beatPosition: number,
  ): void {
    if (element.type === 'note') {
      const midi = pitchToMidi(element.pitch);
      const existing = onsetMap.get(beatPosition);
      if (existing) {
        existing.push(midi);
      } else {
        onsetMap.set(beatPosition, [midi]);
      }
    } else if (element.type === 'chord') {
      const midiValues = element.notes.map((n) => pitchToMidi(n.pitch));
      const existing = onsetMap.get(beatPosition);
      if (existing) {
        existing.push(...midiValues);
      } else {
        onsetMap.set(beatPosition, [...midiValues]);
      }
    } else if (element.type === 'tuplet') {
      let tupletBeat = beatPosition;
      for (const inner of element.elements) {
        collectOnsets(inner, tupletBeat);
        tupletBeat += getElementBeats(inner);
      }
    }
    // rests are skipped
  }

  function getElementBeats(
    element: Composition['tracks'][0]['parts'][0]['voices'][0]['measures'][0]['elements'][0],
  ): number {
    if (element.type === 'tuplet') {
      return element.elements.reduce((sum, el) => sum + getElementBeats(el), 0);
    }
    return durationToBeats(element.duration);
  }
}

/**
 * Apply a time-varying stereo pan envelope to a WAV buffer by modifying PCM samples directly.
 *
 * Uses step interpolation: each envelope point's pan holds until the next point.
 * Pan > 0 attenuates left channel by (1 - pan), pan < 0 attenuates right channel by (1 + pan).
 *
 * @param wavBuffer - Input WAV file as a Buffer
 * @param envelope - Sorted pan envelope points to apply
 * @returns WAV buffer with pan envelope applied
 */
export async function applyStereoPanEnvelope(
  wavBuffer: Buffer,
  envelope: PanEnvelopePoint[],
): Promise<Buffer> {
  if (envelope.length === 0) {
    return wavBuffer;
  }

  const allCentered = envelope.every(p => Math.abs(p.pan) < 0.001);
  if (allCentered) {
    return wavBuffer;
  }

  const wav = parseWav(wavBuffer);
  const { sampleRate, numChannels, bitsPerSample, numFrames } = wav;

  if (numChannels < 2) {
    return wavBuffer; // mono — nothing to pan
  }

  // Find the "data" subchunk offset
  const outBuffer = Buffer.from(wavBuffer);
  const dataOffset = findDataChunkOffset(outBuffer);
  const dataStart = dataOffset + 8;
  const bytesPerSample = bitsPerSample / 8;

  let envIdx = 0;
  let currentPan = envelope[0].timeSeconds <= 0 ? envelope[0].pan : 0;

  for (let frame = 0; frame < numFrames; frame++) {
    const timeSec = frame / sampleRate;

    // Advance envelope index
    while (envIdx < envelope.length && envelope[envIdx].timeSeconds <= timeSec) {
      currentPan = envelope[envIdx].pan;
      envIdx++;
    }

    if (Math.abs(currentPan) < 0.001) continue;

    // Compute per-channel gain: pan > 0 → attenuate left, pan < 0 → attenuate right
    const leftGain = currentPan > 0 ? 1 - currentPan : 1;
    const rightGain = currentPan < 0 ? 1 + currentPan : 1;

    for (let ch = 0; ch < 2; ch++) {
      const gain = ch === 0 ? leftGain : rightGain;
      if (Math.abs(gain - 1.0) < 1e-6) continue;

      const sampleIdx = frame * numChannels + ch;
      const byteOffset = dataStart + sampleIdx * bytesPerSample;

      if (byteOffset + bytesPerSample > outBuffer.length) break;

      if (bitsPerSample === 16) {
        const sample = outBuffer.readInt16LE(byteOffset);
        const gained = Math.round(sample * gain);
        outBuffer.writeInt16LE(Math.max(-32768, Math.min(32767, gained)), byteOffset);
      } else if (bitsPerSample === 24) {
        const lo = outBuffer.readUInt8(byteOffset);
        const mid = outBuffer.readUInt8(byteOffset + 1);
        const hi = outBuffer.readInt8(byteOffset + 2);
        const intVal = (hi << 16) | (mid << 8) | lo;
        const gained = Math.round(intVal * gain);
        const clamped = Math.max(-8388608, Math.min(8388607, gained));
        outBuffer.writeUInt8(clamped & 0xFF, byteOffset);
        outBuffer.writeUInt8((clamped >> 8) & 0xFF, byteOffset + 1);
        outBuffer.writeInt8((clamped >> 16), byteOffset + 2);
      } else if (bitsPerSample === 32) {
        const sample = outBuffer.readFloatLE(byteOffset);
        outBuffer.writeFloatLE(sample * gain, byteOffset);
      }
    }
  }

  return outBuffer;
}

/**
 * Find the byte offset of the "data" subchunk in a WAV buffer.
 */
function findDataChunkOffset(buffer: Buffer): number {
  let offset = 12; // Skip RIFF header
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === 'data') return offset;
    offset += 8 + size;
    if (offset % 2 !== 0) offset += 1;
  }
  throw new Error('WAV "data" subchunk not found');
}
