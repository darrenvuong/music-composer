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

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

import type { Composition, PedalEvent } from 'types';

import {
  BACKEND_SOFT_PEDAL_GAIN,
  VOLUME_EXPRESSION_CURVE_POWER,
} from './audioConfig';

const execAsync = promisify(exec);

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
 * from a Composition's volumeEvents and hairpinEvents.
 *
 * - VolumeEvents with volumeType 'volume' update CC7.
 * - VolumeEvents with volumeType 'expression' update CC11.
 * - HairpinEvents generate interpolated CC11 ramps (15 steps, matching
 *   MidiExporter behavior): crescendo 0.3->1.0, diminuendo 1.0->0.3.
 *
 * At each point: gain = (cc7 * cc11) ^ VOLUME_EXPRESSION_CURVE_POWER
 *
 * @param composition - The composition containing volumeEvents and hairpinEvents
 * @param tempo - Tempo in BPM for beat-to-seconds conversion
 * @returns Sorted array of gain envelope points
 */
export function extractVolumeExpressionEnvelope(
  composition: Composition,
  tempo: number
): GainEnvelopePoint[] {
  // Collect all beat-positioned events with their effect on CC7/CC11
  interface BeatEvent {
    beat: number;
    cc7?: number;
    cc11?: number;
  }

  const beatEvents: BeatEvent[] = [];

  // Process volumeEvents
  if (composition.volumeEvents) {
    for (const ev of composition.volumeEvents) {
      if (ev.volumeType === 'volume') {
        beatEvents.push({ beat: ev.beat, cc7: ev.value });
      } else {
        beatEvents.push({ beat: ev.beat, cc11: ev.value });
      }
    }
  }

  // Process hairpinEvents - generate interpolated CC11 points (15 steps)
  if (composition.hairpinEvents) {
    for (const hairpin of composition.hairpinEvents) {
      const steps = 15;
      const spanBeats = hairpin.endBeat - hairpin.startBeat;

      for (let i = 0; i <= steps; i++) {
        const fraction = i / steps;
        const beatPos = hairpin.startBeat + spanBeats * fraction;

        let value: number;
        if (hairpin.direction === 'crescendo') {
          // Ramp from ~0.3 to ~1.0
          value = 0.3 + 0.7 * fraction;
        } else {
          // diminuendo: ramp from ~1.0 to ~0.3
          value = 1.0 - 0.7 * fraction;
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
    const timeSeconds = ev.beat * 60 / tempo;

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
 * Build an ffmpeg volume filter expression from gain envelope points.
 *
 * Uses nested if(lt(t,...),gain,...) clauses for step interpolation.
 * No comma escaping needed — the expression is written to a filter script
 * file rather than passed on the command line.
 *
 * @param envelope - Sorted gain envelope points
 * @returns ffmpeg volume expression string (unescaped)
 */
function buildVolumeExpression(envelope: GainEnvelopePoint[]): string {
  if (envelope.length === 0) return '1.0';
  if (envelope.length === 1) return envelope[0].gain.toFixed(6);

  // Build from last to first (innermost = last gain value)
  let expr = envelope[envelope.length - 1].gain.toFixed(6);
  for (let i = envelope.length - 2; i >= 0; i--) {
    const nextTime = envelope[i + 1].timeSeconds;
    expr = `if(lt(t,${nextTime.toFixed(6)}),${envelope[i].gain.toFixed(6)},${expr})`;
  }
  return expr;
}

/**
 * Apply a time-varying gain envelope to a WAV buffer using ffmpeg.
 *
 * If the envelope is empty or all gains are 1.0, the buffer is returned
 * unchanged (no ffmpeg invocation).
 *
 * @param wavBuffer - Input WAV file as a Buffer
 * @param envelope - Sorted gain envelope points to apply
 * @returns WAV buffer with gain envelope applied
 */
export async function applyGainEnvelope(
  wavBuffer: Buffer,
  envelope: GainEnvelopePoint[]
): Promise<Buffer> {
  // Skip processing if envelope is empty or all gains are unity
  if (envelope.length === 0) {
    return wavBuffer;
  }

  const allUnity = envelope.every(p => Math.abs(p.gain - 1.0) < 1e-6);
  if (allUnity) {
    return wavBuffer;
  }

  const volumeExpr = buildVolumeExpression(envelope);

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'postrgain-'));

  try {
    const inputPath = path.join(tempDir, 'input.wav');
    const outputPath = path.join(tempDir, 'output.wav');
    const filterPath = path.join(tempDir, 'filter.txt');

    await fs.writeFile(inputPath, wavBuffer);
    // Write filter to file to avoid E2BIG when the expression is large
    await fs.writeFile(filterPath, `volume='${volumeExpr}':eval=frame`);

    const cmd =
      `ffmpeg -y -i "${inputPath}" -filter_script:a "${filterPath}" "${outputPath}"`;

    console.log('[postRenderGain] Applying gain envelope via ffmpeg');
    await execAsync(cmd, { timeout: 120000 });

    return await fs.readFile(outputPath);
  } finally {
    try {
      await fs.rm(tempDir, { recursive: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}
