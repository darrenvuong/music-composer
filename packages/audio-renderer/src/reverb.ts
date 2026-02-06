/**
 * Reverb processing for backend audio exports using ffmpeg.
 *
 * Uses ffmpeg's native audio filters for fast reverb processing,
 * replacing the slow O(n*m) JavaScript convolution.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

/**
 * Default reverb parameters matching frontend (notePlayer.web.ts)
 */
export const DEFAULT_REVERB_DECAY = 2.0;
export const DEFAULT_WET_MIX = 0.15; // 15% wet, 85% dry

/**
 * Options for reverb processing
 */
export interface ReverbOptions {
  /** Decay time in seconds (default: 2.0) */
  decay?: number;
  /** Wet/dry mix: 0 = fully dry, 1 = fully wet (default: 0.15) */
  wetMix?: number;
}

/**
 * Apply reverb to a WAV buffer using ffmpeg.
 * Uses ffmpeg's aecho filter for fast, native reverb processing.
 *
 * @param wavBuffer - Input WAV file buffer
 * @param options - Reverb options (decay, wetMix)
 * @returns Processed WAV buffer with reverb applied
 */
export async function applyReverbToWav(
  wavBuffer: Buffer,
  options: ReverbOptions = {}
): Promise<Buffer> {
  const { decay = DEFAULT_REVERB_DECAY, wetMix = DEFAULT_WET_MIX } = options;

  // Create temp directory for processing
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'reverb-'));
  const inputPath = path.join(tempDir, 'input.wav');
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    // Write input WAV to temp file
    await fs.writeFile(inputPath, wavBuffer);

    // Calculate ffmpeg aecho parameters
    // aecho format: in_gain:out_gain:delays:decays
    // We use multiple delays to simulate room reflections
    // Delays in ms, decays as multipliers (0-1)

    // Scale decay factor (2.0 = long, 0.5 = short)
    const decayScale = Math.min(decay / 2.0, 1.0);

    // Create multi-tap delay for richer reverb
    // Delays at 40ms, 80ms, 120ms, 160ms (early reflections)
    const delays = '40|80|120|160';

    // Decay values decrease with each tap
    const d1 = (0.4 * decayScale).toFixed(2);
    const d2 = (0.3 * decayScale).toFixed(2);
    const d3 = (0.2 * decayScale).toFixed(2);
    const d4 = (0.1 * decayScale).toFixed(2);
    const decays = `${d1}|${d2}|${d3}|${d4}`;

    // in_gain controls dry signal, out_gain controls overall output
    // For 15% wet mix: we want 85% dry + 15% wet
    const inGain = (1 - wetMix * 0.5).toFixed(2); // Slight reduction to prevent clipping
    const outGain = '0.9'; // Slight headroom

    const echoFilter = `aecho=${inGain}:${outGain}:${delays}:${decays}`;

    // Run ffmpeg with aecho filter
    const cmd = `ffmpeg -y -i "${inputPath}" -af "${echoFilter}" "${outputPath}"`;

    await execAsync(cmd, { timeout: 60000 }); // 60 second timeout

    // Read processed output
    const outputBuffer = await fs.readFile(outputPath);

    return outputBuffer;
  } finally {
    // Cleanup temp files
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}
