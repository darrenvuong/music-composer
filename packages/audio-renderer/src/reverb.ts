/**
 * Reverb processing for backend audio exports using ffmpeg.
 *
 * Uses ffmpeg's afir (convolution) filter with a generated impulse response
 * matching the frontend's algorithm for consistent reverb across platforms.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

import {
  REVERB_DECAY,
  REVERB_WET_MIX,
  PEAK_NORMALIZE_TARGET_DB,
  REVERB_IR_SEED,
  LUFS_TARGET,
  HIGH_SHELF_GAIN_DB,
  HIGH_SHELF_FREQUENCY,
} from './audioConfig';

/** Path to the bundled real room impulse response WAV */
const BUNDLED_IR_PATH = path.join(__dirname, '..', 'assets', 'room-ir.wav');

/**
 * Seeded PRNG (Mulberry32) for deterministic impulse response generation.
 * Same seed always produces the same sequence of pseudo-random numbers.
 */
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
 * Generate a stereo impulse response WAV file with exponentially decaying
 * white noise, matching the frontend algorithm in notePlayer.web.ts.
 *
 * The file is cached at a deterministic path so repeated calls with the
 * same parameters reuse the existing file.
 *
 * @returns Absolute path to the generated WAV file
 */
export async function generateImpulseResponseWav(
  decay: number,
  sampleRate: number
): Promise<string> {
  const irDir = path.join(os.tmpdir(), 'music-composer-ir');
  const fileName = `ir-decay${decay}-sr${sampleRate}-seed${REVERB_IR_SEED}.wav`;
  const irPath = path.join(irDir, fileName);

  // Reuse cached file if it exists
  try {
    await fs.access(irPath);
    return irPath;
  } catch {
    // File doesn't exist yet, generate it
  }

  await fs.mkdir(irDir, { recursive: true });

  const numChannels = 2;
  const bitsPerSample = 16;
  const length = Math.floor(sampleRate * decay);
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = length * numChannels * (bitsPerSample / 8);

  // 44-byte WAV header + PCM data
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);

  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Generate interleaved stereo samples: L, R, L, R, ...
  // Use seeded PRNG so the same IR is generated every time
  const random = mulberry32(REVERB_IR_SEED);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    const amplitude = Math.exp(-i / (sampleRate * decay / 3));
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = (random() * 2 - 1) * amplitude;
      // Clamp to 16-bit signed range
      const int16 = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
      buffer.writeInt16LE(int16, offset);
      offset += 2;
    }
  }

  await fs.writeFile(irPath, buffer);
  return irPath;
}

/**
 * Peak-normalize a WAV buffer to a target level using ffmpeg.
 *
 * Two-pass process: detect peak level, then apply a constant linear gain
 * to bring the loudest sample to the target. This is a uniform volume
 * scaling — dynamics, transients, and tonal balance are fully preserved.
 *
 * @param wavBuffer - Input WAV file buffer
 * @param targetDb - Target peak level in dBFS (default: -1)
 * @returns Normalized WAV buffer
 */
export async function peakNormalizeWav(
  wavBuffer: Buffer,
  targetDb: number = PEAK_NORMALIZE_TARGET_DB
): Promise<Buffer> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'normalize-'));
  const inputPath = path.join(tempDir, 'input.wav');
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    await fs.writeFile(inputPath, wavBuffer);

    // Pass 1: detect peak volume
    const detectCmd =
      `ffmpeg -i "${inputPath}" -af volumedetect -f null /dev/null 2>&1`;
    const { stdout } = await execAsync(detectCmd, { timeout: 60000 });

    const match = stdout.match(/max_volume:\s*([-\d.]+)\s*dB/);
    if (!match) {
      // Can't detect peak — return original buffer unchanged
      return wavBuffer;
    }

    const maxVolume = parseFloat(match[1]);
    const adjustment = targetDb - maxVolume;

    // If already within 0.1 dB of target, skip processing
    if (Math.abs(adjustment) < 0.1) {
      return wavBuffer;
    }

    // Pass 2: apply constant gain
    const normalizeCmd =
      `ffmpeg -y -i "${inputPath}" -af "volume=${adjustment.toFixed(2)}dB" "${outputPath}"`;
    await execAsync(normalizeCmd, { timeout: 60000 });

    return await fs.readFile(outputPath);
  } finally {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Apply reverb to a WAV buffer using ffmpeg's afir (convolution) filter.
 *
 * Generates an impulse response matching the frontend algorithm and convolves
 * it with the input using ffmpeg for consistent reverb across platforms.
 *
 * @param wavBuffer - Input WAV file buffer
 * @param options - Reverb options (decay, wetMix)
 * @returns Processed WAV buffer with reverb applied
 */
export async function applyReverbToWav(
  wavBuffer: Buffer,
  options: ReverbOptions = {}
): Promise<Buffer> {
  const { decay = REVERB_DECAY, wetMix = REVERB_WET_MIX } = options;

  // Create temp directory for processing
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'reverb-'));
  const inputPath = path.join(tempDir, 'input.wav');
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    // Write input WAV to temp file
    await fs.writeFile(inputPath, wavBuffer);

    // Read sample rate from input WAV header (bytes 24-27, little-endian uint32)
    const sampleRate =
      wavBuffer.length >= 28
        ? wavBuffer.readUInt32LE(24)
        : 44100;

    // Use bundled real room IR if available, otherwise generate synthetic
    let irPath: string;
    try {
      await fs.access(BUNDLED_IR_PATH);
      irPath = BUNDLED_IR_PATH;
    } catch {
      console.warn('[reverb] Bundled room IR not found, using synthetic IR');
      irPath = await generateImpulseResponseWav(decay, sampleRate);
    }

    // afir's "dry" and "wet" params are input gain and output gain, NOT
    // a dry/wet mix. To get a proper reverb mix, split the signal: send one
    // copy through the convolver and mix it back with the original.
    const dryVol = (1 - wetMix).toFixed(4);
    const wetVol = wetMix.toFixed(4);

    const cmd =
      `ffmpeg -y -i "${inputPath}" -i "${irPath}"` +
      ` -filter_complex "` +
      `[0]asplit=2[dry][towet];` +
      `[towet][1]afir[wet];` +
      `[dry]volume=${dryVol}[dryvol];` +
      `[wet]volume=${wetVol}[wetvol];` +
      `[dryvol][wetvol]amix=inputs=2:duration=longest:normalize=0` +
      `" "${outputPath}"`;

    await execAsync(cmd, { timeout: 60000 });

    // Read processed output
    const outputBuffer = await fs.readFile(outputPath);

    return outputBuffer;
  } finally {
    // Cleanup temp files (but not the cached IR)
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * LUFS-normalize a WAV buffer using ffmpeg's loudnorm filter (EBU R128).
 *
 * Two-pass process: measure integrated loudness, then apply linear gain
 * to reach the target LUFS with a true peak ceiling. This normalizes
 * perceived loudness rather than just peak level.
 *
 * @param wavBuffer - Input WAV file buffer
 * @param targetLufs - Target integrated loudness in LUFS (default: -14)
 * @param truePeakLimit - Maximum true peak in dBTP (default: -1)
 * @returns Normalized WAV buffer
 */
export async function lufsNormalizeWav(
  wavBuffer: Buffer,
  targetLufs: number = LUFS_TARGET,
  truePeakLimit: number = PEAK_NORMALIZE_TARGET_DB
): Promise<Buffer> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lufsnorm-'));
  const inputPath = path.join(tempDir, 'input.wav');
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    await fs.writeFile(inputPath, wavBuffer);

    // Pass 1: measure loudness stats
    const measureCmd =
      `ffmpeg -i "${inputPath}" -af "loudnorm=I=${targetLufs}:TP=${truePeakLimit}:LRA=11:print_format=json" -f null /dev/null 2>&1`;
    const { stdout: measureOut } = await execAsync(measureCmd, { timeout: 120000 });

    // Parse the JSON stats from loudnorm output
    const jsonMatch = measureOut.match(/\{[\s\S]*"input_i"[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn('[lufsNorm] Could not parse loudnorm stats, returning original');
      return wavBuffer;
    }

    const stats = JSON.parse(jsonMatch[0]);

    // Pass 2: apply measured correction with dynamic normalization
    // (adjusts gain over time to reach target LUFS while respecting true peak limit)
    const normalizeCmd =
      `ffmpeg -y -i "${inputPath}" -af "loudnorm=I=${targetLufs}:TP=${truePeakLimit}:LRA=11:` +
      `measured_I=${stats.input_i}:measured_LRA=${stats.input_lra}:` +
      `measured_TP=${stats.input_tp}:measured_thresh=${stats.input_thresh}:` +
      `print_format=summary" "${outputPath}"`;
    await execAsync(normalizeCmd, { timeout: 120000 });

    return await fs.readFile(outputPath);
  } finally {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Apply a high shelf EQ to a WAV buffer using ffmpeg.
 * Boosts or cuts all frequencies above the specified frequency.
 *
 * No-op if gain is 0 dB.
 *
 * @param wavBuffer - Input WAV file buffer
 * @param gainDb - Shelf gain in dB (positive = boost, negative = cut, 0 = no-op)
 * @param frequency - Shelf frequency in Hz
 * @returns Processed WAV buffer
 */
export async function applyHighShelfToWav(
  wavBuffer: Buffer,
  gainDb: number = HIGH_SHELF_GAIN_DB,
  frequency: number = HIGH_SHELF_FREQUENCY
): Promise<Buffer> {
  if (gainDb === 0) {
    return wavBuffer;
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'highshelf-'));
  const inputPath = path.join(tempDir, 'input.wav');
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    await fs.writeFile(inputPath, wavBuffer);

    const cmd =
      `ffmpeg -y -i "${inputPath}" -af "highshelf=f=${frequency}:g=${gainDb}" "${outputPath}"`;
    await execAsync(cmd, { timeout: 60000 });

    return await fs.readFile(outputPath);
  } finally {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

