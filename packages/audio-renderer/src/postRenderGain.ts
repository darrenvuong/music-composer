/**
 * Post-render gain envelope processing for the backend audio export pipeline.
 *
 * Reads CC7 (volume), CC11 (expression), and soft pedal events from a
 * Composition, builds gain envelopes, and applies them to rendered WAV buffers
 * via ffmpeg.
 *
 * The backend pipeline strips CC7/CC11/CC67 from MIDI before sfizz rendering
 * (so sfizz doesn't apply them as linear gain), then applies them here as
 * post-render gain envelopes with the correct curve power.
 */

import type { Composition, PedalEvent, VolumeEvent, HairpinEvent } from 'types';

import {
  BACKEND_SOFT_PEDAL_GAIN,
  VOLUME_EXPRESSION_CURVE_POWER,
  HAIRPIN_INTERPOLATION_STEPS,
  HAIRPIN_CRESCENDO_MIN,
  HAIRPIN_CRESCENDO_MAX,
} from './audioConfig';
import { parseWav } from './wavParser';

/**
 * A single point in a time-varying gain envelope.
 * Gain is applied as step interpolation (holds until the next point).
 */
export interface GainEnvelopePoint {
  timeSeconds: number;
  gain: number;
}

/**
 * Extract a combined CC7 (volume) and CC11 (expression) gain envelope
 * from volume and hairpin events.
 *
 * - VolumeEvents with volumeType 'volume' update CC7.
 * - VolumeEvents with volumeType 'expression' update CC11.
 * - HairpinEvents generate interpolated CC11 ramps (15 steps, matching
 *   MidiExporter behavior): crescendo 0.3->1.0, diminuendo 1.0->0.3.
 *
 * At each point: gain = (cc7 * cc11) ^ VOLUME_EXPRESSION_CURVE_POWER
 *
 * Overloaded: accepts either a Composition (backward compat) or direct event arrays.
 *
 * @param compositionOrVolumeEvents - Composition or VolumeEvent array
 * @param tempoOrHairpinEvents - Tempo (if first arg is Composition) or HairpinEvent array
 * @param tempo - Tempo in BPM (if first arg is event array)
 * @returns Sorted array of gain envelope points
 */
export function extractVolumeExpressionEnvelope(
  compositionOrVolumeEvents: Composition | VolumeEvent[] | undefined,
  tempoOrHairpinEvents: number | HairpinEvent[] | undefined,
  tempo?: number
): GainEnvelopePoint[] {
  let volumeEvents: VolumeEvent[] | undefined;
  let hairpinEvents: HairpinEvent[] | undefined;
  let bpm: number;

  if (typeof tempoOrHairpinEvents === 'number') {
    // Legacy signature: (composition, tempo)
    const composition = compositionOrVolumeEvents as Composition;
    volumeEvents = composition.volumeEvents;
    hairpinEvents = composition.hairpinEvents;
    bpm = tempoOrHairpinEvents;
  } else {
    // New signature: (volumeEvents, hairpinEvents, tempo)
    volumeEvents = compositionOrVolumeEvents as VolumeEvent[] | undefined;
    hairpinEvents = tempoOrHairpinEvents as HairpinEvent[] | undefined;
    bpm = tempo!;
  }

  // Collect all beat-positioned events with their effect on CC7/CC11
  interface BeatEvent {
    beat: number;
    cc7?: number;
    cc11?: number;
  }

  const beatEvents: BeatEvent[] = [];

  // Process volumeEvents
  if (volumeEvents) {
    for (const ev of volumeEvents) {
      if (ev.volumeType === 'volume') {
        beatEvents.push({ beat: ev.beat, cc7: ev.value });
      } else {
        beatEvents.push({ beat: ev.beat, cc11: ev.value });
      }
    }
  }

  // Process hairpinEvents - generate interpolated CC11 points (15 steps)
  if (hairpinEvents) {
    for (const hairpin of hairpinEvents) {
      const steps = HAIRPIN_INTERPOLATION_STEPS;
      const spanBeats = hairpin.endBeat - hairpin.startBeat;
      const range = HAIRPIN_CRESCENDO_MAX - HAIRPIN_CRESCENDO_MIN;

      for (let i = 0; i <= steps; i++) {
        const fraction = i / steps;
        const beatPos = hairpin.startBeat + spanBeats * fraction;

        let value: number;
        if (hairpin.direction === 'crescendo') {
          value = HAIRPIN_CRESCENDO_MIN + range * fraction;
        } else {
          // diminuendo: ramp from max to min
          value = HAIRPIN_CRESCENDO_MAX - range * fraction;
        }

        beatEvents.push({ beat: beatPos, cc11: value });
      }
    }
  }

  if (beatEvents.length === 0) {
    return [];
  }

  // Sort by beat position
  beatEvents.sort((a, b) => a.beat - b.beat);

  // Walk through events tracking current CC7 and CC11 values
  let cc7 = 1.0;
  let cc11 = 1.0;
  const envelope: GainEnvelopePoint[] = [];

  for (const ev of beatEvents) {
    if (ev.cc7 !== undefined) {
      cc7 = ev.cc7;
    }
    if (ev.cc11 !== undefined) {
      cc11 = ev.cc11;
    }

    const combined = cc7 * cc11;
    const gain = Math.pow(combined, VOLUME_EXPRESSION_CURVE_POWER);
    const timeSeconds = ev.beat * 60 / bpm;

    envelope.push({ timeSeconds, gain });
  }

  return envelope;
}

/**
 * Extract a gain envelope for soft pedal (una corda) events.
 *
 * When the soft pedal is down, gain = BACKEND_SOFT_PEDAL_GAIN ^ VOLUME_EXPRESSION_CURVE_POWER.
 * When the soft pedal is up, gain = 1.0.
 *
 * @param pedalEvents - Array of pedal events from the composition
 * @param tempo - Tempo in BPM for beat-to-seconds conversion
 * @returns Sorted array of gain envelope points
 */
export function extractSoftPedalEnvelope(
  pedalEvents: PedalEvent[] | undefined,
  tempo: number
): GainEnvelopePoint[] {
  if (!pedalEvents) {
    return [];
  }

  const softPedals = pedalEvents.filter(p => p.pedalType === 'soft');
  if (softPedals.length === 0) {
    return [];
  }

  const pedalDownGain = Math.pow(BACKEND_SOFT_PEDAL_GAIN, VOLUME_EXPRESSION_CURVE_POWER);
  const envelope: GainEnvelopePoint[] = [];

  for (const pedal of softPedals) {
    const downTime = pedal.startBeat * 60 / tempo;
    const upTime = pedal.endBeat * 60 / tempo;

    envelope.push({ timeSeconds: downTime, gain: pedalDownGain });
    envelope.push({ timeSeconds: upTime, gain: 1.0 });
  }

  // Sort by time (pedal events may not be in order)
  envelope.sort((a, b) => a.timeSeconds - b.timeSeconds);

  return envelope;
}

/**
 * Merge multiple gain envelopes into a single combined envelope.
 *
 * At each time point from any envelope, the effective gain is the product
 * of all envelope values at that time. Each envelope uses step interpolation
 * (the most recent point's gain at or before the current time).
 *
 * @param envelopes - Variable number of gain envelope arrays to merge
 * @returns Sorted array of combined gain envelope points
 */
export function mergeGainEnvelopes(
  ...envelopes: GainEnvelopePoint[][]
): GainEnvelopePoint[] {
  // Filter out empty envelopes
  const nonEmpty = envelopes.filter(e => e.length > 0);

  if (nonEmpty.length === 0) {
    return [];
  }
  if (nonEmpty.length === 1) {
    return [...nonEmpty[0]];
  }

  // Collect all unique time points across all envelopes
  const timeSet = new Set<number>();
  for (const env of nonEmpty) {
    for (const point of env) {
      timeSet.add(point.timeSeconds);
    }
  }

  const allTimes = Array.from(timeSet).sort((a, b) => a - b);

  // For each time point, compute the product of all envelope values
  const merged: GainEnvelopePoint[] = [];

  for (const t of allTimes) {
    let combinedGain = 1.0;

    for (const env of nonEmpty) {
      // Find the most recent point at or before time t (step interpolation)
      let envGain = 1.0; // Default if no point exists before this time
      for (let i = env.length - 1; i >= 0; i--) {
        if (env[i].timeSeconds <= t) {
          envGain = env[i].gain;
          break;
        }
      }
      combinedGain *= envGain;
    }

    merged.push({ timeSeconds: t, gain: combinedGain });
  }

  return merged;
}

/**
 * Apply a time-varying gain envelope to a WAV buffer by modifying PCM samples directly.
 *
 * Uses step interpolation: each envelope point's gain holds until the next point.
 * No ffmpeg dependency — works with any number of envelope points.
 *
 * If the envelope is empty or all gains are 1.0, the buffer is returned unchanged.
 *
 * @param wavBuffer - Input WAV file as a Buffer
 * @param envelope - Sorted gain envelope points to apply
 * @returns WAV buffer with gain envelope applied
 */
export async function applyGainEnvelope(
  wavBuffer: Buffer,
  envelope: GainEnvelopePoint[]
): Promise<Buffer> {
  if (envelope.length === 0) {
    return wavBuffer;
  }

  const allUnity = envelope.every(p => Math.abs(p.gain - 1.0) < 1e-6);
  if (allUnity) {
    return wavBuffer;
  }

  const wav = parseWav(wavBuffer);
  const { sampleRate, numChannels, bitsPerSample, numFrames } = wav;

  // Find the "data" subchunk offset in the original buffer so we can write back in-place
  const outBuffer = Buffer.from(wavBuffer);
  const dataOffset = findDataChunkOffset(outBuffer);
  const dataStart = dataOffset + 8; // skip chunk ID + size
  const bytesPerSample = bitsPerSample / 8;

  // Walk through frames, applying gain via step interpolation
  let envIdx = 0;
  let currentGain = envelope.length > 0 && envelope[0].timeSeconds <= 0 ? envelope[0].gain : 1.0;

  console.log(`[postRenderGain] Applying gain envelope (${envelope.length} points) to ${numFrames} frames`);

  for (let frame = 0; frame < numFrames; frame++) {
    const timeSec = frame / sampleRate;

    // Advance envelope index to find the current gain at this time
    while (envIdx < envelope.length && envelope[envIdx].timeSeconds <= timeSec) {
      currentGain = envelope[envIdx].gain;
      envIdx++;
    }

    // Apply gain to all channels for this frame
    for (let ch = 0; ch < numChannels; ch++) {
      const sampleIdx = frame * numChannels + ch;
      const byteOffset = dataStart + sampleIdx * bytesPerSample;

      if (byteOffset + bytesPerSample > outBuffer.length) break;

      if (bitsPerSample === 16) {
        const sample = outBuffer.readInt16LE(byteOffset);
        const gained = Math.round(sample * currentGain);
        outBuffer.writeInt16LE(Math.max(-32768, Math.min(32767, gained)), byteOffset);
      } else if (bitsPerSample === 24) {
        const lo = outBuffer.readUInt8(byteOffset);
        const mid = outBuffer.readUInt8(byteOffset + 1);
        const hi = outBuffer.readInt8(byteOffset + 2);
        const intVal = (hi << 16) | (mid << 8) | lo;
        const gained = Math.round(intVal * currentGain);
        const clamped = Math.max(-8388608, Math.min(8388607, gained));
        outBuffer.writeUInt8(clamped & 0xFF, byteOffset);
        outBuffer.writeUInt8((clamped >> 8) & 0xFF, byteOffset + 1);
        outBuffer.writeInt8((clamped >> 16), byteOffset + 2);
      } else if (bitsPerSample === 32) {
        // IEEE float
        const sample = outBuffer.readFloatLE(byteOffset);
        outBuffer.writeFloatLE(sample * currentGain, byteOffset);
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
