import ffmpeg from 'fluent-ffmpeg';
import { Readable, PassThrough } from 'stream';
import type { AudioQuality } from './types';
import { QUALITY_BITRATES } from './types';

/**
 * Error thrown when FFmpeg is not installed or not available
 */
export class FFmpegNotFoundError extends Error {
  constructor() {
    super(
      'FFmpeg is not installed or not found in PATH. ' +
      'Install FFmpeg to enable MP3 conversion:\n' +
      '  macOS: brew install ffmpeg\n' +
      '  Ubuntu: apt-get install ffmpeg\n' +
      '  Windows: choco install ffmpeg'
    );
    this.name = 'FFmpegNotFoundError';
  }
}

/**
 * Check if FFmpeg is installed and available
 */
export function checkFfmpegInstalled(): Promise<boolean> {
  return new Promise((resolve) => {
    ffmpeg.getAvailableFormats((err, formats) => {
      resolve(!err && !!formats);
    });
  });
}

/**
 * Get FFmpeg version string
 * Useful for debugging and logging
 */
export function getFfmpegVersion(): Promise<string | null> {
  return new Promise((resolve) => {
    ffmpeg.getAvailableFormats((err, formats) => {
      if (err || !formats) {
        resolve(null);
        return;
      }

      // Get version from ffmpeg command
      const command = ffmpeg();
      command.ffprobe((probeErr: Error | null) => {
        if (probeErr) {
          // If ffprobe fails, ffmpeg is still likely available
          resolve('FFmpeg available (version unknown)');
        } else {
          resolve('FFmpeg available');
        }
      });
    });
  });
}

/**
 * Convert WAV audio buffer to MP3 format
 *
 * @param wavBuffer - WAV audio data as Buffer
 * @param quality - Audio quality preset (default: 'high')
 * @returns Promise resolving to MP3 audio buffer
 * @throws FFmpegNotFoundError if FFmpeg is not installed
 */
export async function convertWavToMp3(
  wavBuffer: Buffer,
  quality: AudioQuality = 'high'
): Promise<Buffer> {
  // Check FFmpeg availability first
  const ffmpegAvailable = await checkFfmpegInstalled();
  if (!ffmpegAvailable) {
    throw new FFmpegNotFoundError();
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    // Create readable stream from input buffer
    const inputStream = Readable.from(wavBuffer);

    // Create passthrough stream to collect output
    const outputStream = new PassThrough();

    outputStream.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    outputStream.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    outputStream.on('error', (err) => {
      reject(new Error(`MP3 conversion stream error: ${err.message}`));
    });

    // Run FFmpeg conversion
    ffmpeg(inputStream)
      .inputFormat('wav')
      .audioCodec('libmp3lame')
      .audioBitrate(QUALITY_BITRATES[quality])
      .format('mp3')
      .on('error', (err: Error) => {
        reject(new Error(`FFmpeg conversion error: ${err.message}`));
      })
      .pipe(outputStream, { end: true });
  });
}

/**
 * Get the bitrate string for a quality preset
 */
export function getBitrateForQuality(quality: AudioQuality): string {
  return QUALITY_BITRATES[quality];
}
