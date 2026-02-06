import { Composition } from 'types';
import { compositionToMidi } from 'midi-exporter';
import {
  convertWavToMp3,
  renderMidiWithSfizz,
  isSfizzAvailable,
  getSalamanderSfzPath,
  applyReverbToWav,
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

// Renderer state
let initialized = false;
let cachedSfzPath: string | null = null;

/**
 * Initialize the export service.
 * Requires sfizz - fails fast if not available.
 */
export async function initializeExportService(): Promise<void> {
  if (initialized) {
    return;
  }

  // Check if sfizz is available (Docker container or native install)
  const sfizzAvailable = await isSfizzAvailable();

  if (!sfizzAvailable) {
    throw new Error(
      'sfizz_render is not available. Run the backend in Docker: docker-compose up backend'
    );
  }

  cachedSfzPath = process.env.SALAMANDER_SFZ_PATH || getSalamanderSfzPath();
  initialized = true;
  console.log(`Export service initialized with sfizz (SFZ: ${cachedSfzPath})`);
}

/**
 * Render a composition to audio in the specified format.
 * Uses sfizz for high-quality rendering.
 *
 * @param composition - The composition to render
 * @param options - Export options (format, quality)
 * @returns Buffer containing audio data with content type and filename
 */
export async function renderCompositionToAudio(
  composition: Composition,
  options: ExportOptions
): Promise<ExportResult> {
  // Ensure service is initialized
  if (!initialized) {
    await initializeExportService();
  }

  if (!cachedSfzPath) {
    throw new Error('Export service not initialized');
  }

  // 1. Convert composition to MIDI
  const midiArrayBuffer = compositionToMidi(composition);
  const midiBuffer = Buffer.from(midiArrayBuffer);

  // 2. Render MIDI to WAV using sfizz
  const result = await renderMidiWithSfizz(midiBuffer, {
    sfzPath: cachedSfzPath,
    quality: options.quality,
  });
  let wavBuffer = result.buffer;

  // 3. Apply reverb using ffmpeg (fast native processing)
  wavBuffer = await applyReverbToWav(wavBuffer, {
    decay: 2.0,
    wetMix: 0.15,
  });

  // 4. Convert to requested format
  let finalBuffer: Buffer;
  let contentType: string;

  if (options.format === 'mp3') {
    finalBuffer = await convertWavToMp3(wavBuffer, options.quality);
    contentType = 'audio/mpeg';
  } else {
    finalBuffer = wavBuffer;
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
  return initialized;
}

/**
 * Get information about the current renderer.
 */
export function getRendererInfo(): {
  type: 'sfizz';
  path: string | null;
} {
  return {
    type: 'sfizz',
    path: cachedSfzPath,
  };
}
