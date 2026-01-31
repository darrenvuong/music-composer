import { Composition } from 'types';
import { compositionToMidi } from 'midi-exporter';
import {
  renderMidiToWav,
  convertWavToMp3,
  initializeSynthesizer,
  loadSoundfont,
  AudioQuality,
} from 'audio-renderer';

export type AudioFormat = 'mp3' | 'wav';

export interface ExportOptions {
  format: AudioFormat;
  quality: AudioQuality;
}

export interface ExportResult {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

// Cached synthesizer state
let synthInitialized = false;
let cachedSoundfontPath: string | null = null;

/**
 * Initialize the export service by loading the synthesizer and soundfont.
 * Should be called before rendering audio.
 */
export async function initializeExportService(): Promise<void> {
  const soundfontPath =
    process.env.SOUNDFONT_PATH ||
    './assets/soundfonts/FluidR3_GM.sf2';

  if (!synthInitialized) {
    await initializeSynthesizer();
    await loadSoundfont(soundfontPath);
    cachedSoundfontPath = soundfontPath;
    synthInitialized = true;
  }
}

/**
 * Render a composition to audio in the specified format.
 *
 * @param composition - The composition to render
 * @param options - Export options (format, quality)
 * @returns Buffer containing audio data with content type and filename
 */
export async function renderCompositionToAudio(
  composition: Composition,
  options: ExportOptions
): Promise<ExportResult> {
  // 1. Convert composition to MIDI
  const midiArrayBuffer = compositionToMidi(composition);
  const midiBuffer = Buffer.from(midiArrayBuffer);

  // 2. Render MIDI to WAV
  const wavResult = await renderMidiToWav(midiBuffer, {
    quality: options.quality,
    soundfontPath: cachedSoundfontPath || process.env.SOUNDFONT_PATH || './assets/soundfonts/FluidR3_GM.sf2',
  });

  // 3. Convert to requested format
  let finalBuffer: Buffer;
  let contentType: string;

  if (options.format === 'mp3') {
    finalBuffer = await convertWavToMp3(wavResult.buffer, options.quality);
    contentType = 'audio/mpeg';
  } else {
    finalBuffer = wavResult.buffer;
    contentType = 'audio/wav';
  }

  // Generate filename from composition title
  const sanitizedTitle = composition.title
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 50);
  const filename = `${sanitizedTitle || 'composition'}.${options.format}`;

  return { buffer: finalBuffer, contentType, filename };
}

/**
 * Check if the export service is initialized and ready.
 */
export function isExportServiceReady(): boolean {
  return synthInitialized;
}
