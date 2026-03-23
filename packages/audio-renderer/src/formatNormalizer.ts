/**
 * Audio format normalizer — converts any audio format to WAV for analysis.
 *
 * Shells out to ffmpeg to convert WebM, MP3, OGG, FLAC, etc. to a
 * standardized 48kHz 32-bit float WAV for consistent metric analysis.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

/**
 * Detect file format from buffer magic bytes.
 */
function detectFormat(buffer: Buffer): string {
  if (buffer.length < 12) return 'unknown';

  const magic4 = buffer.toString('ascii', 0, 4);

  // WAV: starts with RIFF....WAVE
  if (magic4 === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE') {
    return 'wav';
  }

  // FLAC: starts with fLaC
  if (magic4 === 'fLaC') {
    return 'flac';
  }

  // OGG/WebM container: starts with OggS
  if (magic4 === 'OggS') {
    return 'ogg';
  }

  // WebM/Matroska: starts with 0x1A45DFA3
  if (buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3) {
    return 'webm';
  }

  // MP3: starts with ID3 tag or sync word (0xFF 0xFB/0xF3/0xF2)
  if (magic4.startsWith('ID3') || (buffer[0] === 0xFF && (buffer[1] & 0xE0) === 0xE0)) {
    return 'mp3';
  }

  return 'unknown';
}

/**
 * Normalize any audio buffer to 48kHz 32-bit float stereo WAV.
 *
 * If the input is already a 48kHz WAV, it is returned as-is (no re-encoding).
 * Otherwise, ffmpeg converts it to a standardized format for consistent analysis.
 *
 * @param inputBuffer - Audio file buffer (WAV, WebM, MP3, OGG, FLAC, etc.)
 * @param formatHint - Optional format hint (e.g., 'webm', 'mp3'). Auto-detected if omitted.
 * @returns WAV buffer suitable for analyzeAudio()
 */
export async function normalizeToWav(
  inputBuffer: Buffer,
  formatHint?: string,
): Promise<Buffer> {
  const format = formatHint || detectFormat(inputBuffer);

  // If already WAV, check if it needs resampling
  if (format === 'wav') {
    // Quick check: is it already 48kHz? Read sample rate from header.
    if (inputBuffer.length >= 28) {
      const sampleRate = inputBuffer.readUInt32LE(24);
      if (sampleRate === 48000) {
        return inputBuffer; // Already in target format
      }
    }
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-norm-'));
  const ext = format === 'unknown' ? 'bin' : format;
  const inputPath = path.join(tempDir, `input.${ext}`);
  const outputPath = path.join(tempDir, 'output.wav');

  try {
    await fs.writeFile(inputPath, inputBuffer);

    // Convert to 48kHz 32-bit float stereo WAV
    // Use pcm_f32le codec explicitly — `-sample_fmt flt` alone fails on ffmpeg 7+/8+
    const cmd = `ffmpeg -y -i "${inputPath}" -ar 48000 -c:a pcm_f32le -ac 2 "${outputPath}"`;
    await execAsync(cmd, { timeout: 120000 });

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
 * Normalize an audio file on disk to WAV.
 * Convenience wrapper that reads the file, normalizes, and returns the buffer.
 */
export async function normalizeFileToWav(filePath: string): Promise<Buffer> {
  const buffer = await fs.readFile(filePath);
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  return normalizeToWav(buffer, ext);
}
