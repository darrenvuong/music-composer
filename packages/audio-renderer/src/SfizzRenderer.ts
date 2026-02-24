/**
 * SFZ audio renderer using sfizz CLI.
 * Provides highest quality audio rendering with 48kHz 24bit samples.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import type { RenderResult, AudioQuality } from './types';
import { QUALITY_SAMPLE_RATES } from './types';

const execAsync = promisify(exec);

/**
 * Check if sfizz_render is available on the system
 */
export async function isSfizzAvailable(): Promise<boolean> {
  try {
    await execAsync('which sfizz_render');
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the sample rate for a given quality preset
 */
function getSampleRate(quality: AudioQuality = 'high'): number {
  return QUALITY_SAMPLE_RATES[quality];
}

export interface SfizzRenderOptions {
  /** Path to the SFZ file */
  sfzPath: string;
  /** Audio quality preset */
  quality?: AudioQuality;
  /** Custom sample rate (overrides quality preset) */
  sampleRate?: number;
  /** Enable verbose output */
  verbose?: boolean;
  /** 1-indexed track number for multi-track MIDI files. If omitted, renders all tracks. */
  trackNumber?: number;
}

/**
 * Render MIDI data to WAV using sfizz CLI.
 *
 * @param midiData - MIDI file data as Buffer
 * @param options - Rendering options including SFZ path
 * @returns Promise resolving to RenderResult with WAV buffer
 */
export async function renderMidiWithSfizz(
  midiData: Buffer,
  options: SfizzRenderOptions
): Promise<RenderResult> {
  const { sfzPath, quality = 'high', verbose = false } = options;
  const sampleRate = options.sampleRate || getSampleRate(quality);

  // Verify sfizz is available
  const available = await isSfizzAvailable();
  if (!available) {
    throw new Error(
      'sfizz_render is not installed. Install sfizz or use Docker container.'
    );
  }

  // Verify SFZ file exists
  try {
    await fs.access(sfzPath);
  } catch {
    throw new Error(`SFZ file not found: ${sfzPath}`);
  }

  // Create temp directory for intermediate files
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sfizz-'));
  const midiPath = path.join(tempDir, 'input.mid');
  const wavPath = path.join(tempDir, 'output.wav');

  try {
    // Write MIDI data to temp file
    await fs.writeFile(midiPath, midiData);

    // Build sfizz_render command
    const args = [
      `--sfz "${sfzPath}"`,
      `--midi "${midiPath}"`,
      `--wav "${wavPath}"`,
      `-s ${sampleRate}`,
    ];

    // Select specific track from multi-track MIDI (1-indexed)
    if (options.trackNumber !== undefined) {
      args.push(`-t ${options.trackNumber}`);
    }

    args.push('--use-eot'); // Stop rendering at end of MIDI

    if (verbose) {
      args.push('-v');
    }

    // Log the command for debugging
    console.log('[sfizz] Rendering with command:', `sfizz_render ${args.join(' ')}`)

    const command = `sfizz_render ${args.join(' ')}`;

    // Execute sfizz_render
    const { stderr } = await execAsync(command, {
      timeout: 300000, // 5 minute timeout for long pieces
    });

    if (verbose && stderr) {
      console.log('sfizz_render output:', stderr);
    }

    // Read the rendered WAV file
    const wavBuffer = await fs.readFile(wavPath);

    // Calculate duration from WAV header
    // WAV header: bytes 28-31 = byte rate, bytes 40-43 = data size
    const byteRate = wavBuffer.readUInt32LE(28);
    const dataSize = wavBuffer.readUInt32LE(40);
    const durationSeconds = dataSize / byteRate;

    return {
      buffer: wavBuffer,
      format: 'wav',
      sampleRate,
      durationSeconds,
    };
  } finally {
    // Clean up temp files
    try {
      await fs.rm(tempDir, { recursive: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Get the path to the Salamander Grand Piano SFZ file.
 * Checks common locations and environment variable.
 */
export function getSalamanderSfzPath(): string {
  // Check environment variable first
  if (process.env.SALAMANDER_SFZ_PATH) {
    return process.env.SALAMANDER_SFZ_PATH;
  }

  // Common paths to check
  const possiblePaths = [
    '/app/soundfonts/SalamanderGrandPiano-SFZ+FLAC-V3+20200602/SalamanderGrandPiano-V3+20200602.sfz',
    './soundfonts/SalamanderGrandPiano-SFZ+FLAC-V3+20200602/SalamanderGrandPiano-V3+20200602.sfz',
    './assets/soundfonts/SalamanderGrandPiano-SFZ+FLAC-V3+20200602/SalamanderGrandPiano-V3+20200602.sfz',
  ];

  // Return first path (caller should verify it exists)
  return process.env.SALAMANDER_SFZ_PATH || possiblePaths[0];
}
