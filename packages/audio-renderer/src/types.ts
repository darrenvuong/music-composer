/**
 * Audio quality presets for rendering and conversion
 */
export type AudioQuality = 'standard' | 'high' | 'studio';

/**
 * Supported audio output formats
 */
export type AudioFormat = 'wav' | 'mp3';

/**
 * Options for MIDI to audio rendering
 */
export interface RenderOptions {
  /** Sample rate in Hz (default: 44100) */
  sampleRate?: number;
  /** Audio quality preset (default: 'high') */
  quality?: AudioQuality;
  /** Output format (default: 'wav') */
  format?: AudioFormat;
  /** Path to soundfont file (defaults to SOUNDFONT_PATH env var) */
  soundfontPath?: string;
}

/**
 * Result of rendering MIDI to audio
 */
export interface RenderResult {
  /** Audio data buffer */
  buffer: Buffer;
  /** Output format */
  format: AudioFormat;
  /** Sample rate in Hz */
  sampleRate: number;
  /** Duration in seconds */
  durationSeconds: number;
}

/**
 * Quality-specific sample rates
 */
export const QUALITY_SAMPLE_RATES: Record<AudioQuality, number> = {
  standard: 44100,
  high: 48000,
  studio: 96000,
};

/**
 * MP3 bitrates by quality
 */
export const QUALITY_BITRATES: Record<AudioQuality, string> = {
  standard: '128k',
  high: '192k',
  studio: '320k',
};
