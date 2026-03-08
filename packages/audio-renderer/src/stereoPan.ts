/**
 * Stereo positioning for backend audio export.
 *
 * Matches the frontend's pitch-based panning algorithm: low notes pan
 * slightly left, high notes pan slightly right, weighted by duration.
 * Uses ffmpeg stereotools filter to apply the computed pan value.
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

const execAsync = promisify(exec);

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
