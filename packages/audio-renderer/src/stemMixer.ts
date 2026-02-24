/**
 * WAV stem mixing utilities for multi-instrument backend rendering.
 *
 * Uses ffmpeg amix filter with normalize=0 to preserve calibrated gain values.
 * Single-stem and unity-gain shortcuts avoid unnecessary ffmpeg invocations.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

export interface StemMixOptions {
  /** Sample rate for output (default: 48000) */
  sampleRate?: number;
}

/**
 * Mix multiple WAV stems into a single stereo WAV using ffmpeg amix.
 * Each stem buffer is a complete WAV file.
 * Uses normalize=0 to preserve calibrated gain values (no auto-normalization).
 */
export async function mixWavStems(
  stems: Buffer[],
  options: StemMixOptions = {}
): Promise<Buffer> {
  if (stems.length === 0) {
    throw new Error('No stems to mix');
  }
  if (stems.length === 1) {
    return stems[0]; // Single stem, no mixing needed
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stemmix-'));

  try {
    // Write each stem to a temp file
    const stemPaths: string[] = [];
    for (let i = 0; i < stems.length; i++) {
      const stemPath = path.join(tempDir, `stem_${i}.wav`);
      await fs.writeFile(stemPath, stems[i]);
      stemPaths.push(stemPath);
    }

    const outputPath = path.join(tempDir, 'mixed.wav');

    // Build ffmpeg command with amix filter
    const inputs = stemPaths.map(p => `-i "${p}"`).join(' ');
    const filterInputs = stemPaths.map((_, i) => `[${i}:a]`).join('');
    const cmd = `ffmpeg -y ${inputs} -filter_complex ` +
      `"${filterInputs}amix=inputs=${stems.length}:duration=longest:normalize=0" ` +
      `"${outputPath}"`;

    console.log(`[stemMixer] Mixing ${stems.length} stems`);
    await execAsync(cmd, { timeout: 300000 });

    return await fs.readFile(outputPath);
  } finally {
    try {
      await fs.rm(tempDir, { recursive: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Apply gain (volume multiplier) to a WAV buffer using ffmpeg volume filter.
 * Returns a new WAV buffer with adjusted levels.
 */
export async function applyGainToWav(
  wavBuffer: Buffer,
  gain: number
): Promise<Buffer> {
  if (gain === 1.0) {
    return wavBuffer; // No adjustment needed
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gain-'));

  try {
    const inputPath = path.join(tempDir, 'input.wav');
    const outputPath = path.join(tempDir, 'output.wav');

    await fs.writeFile(inputPath, wavBuffer);

    const cmd = `ffmpeg -y -i "${inputPath}" -af "volume=${gain}" "${outputPath}"`;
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
