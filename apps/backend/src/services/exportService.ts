import { Composition } from 'types';
import { compositionToMidi } from 'midi-exporter';
import {
  renderMidiToWav,
  convertWavToMp3,
  initializeSynthesizer,
  loadSoundfont,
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
let rendererType: 'sfizz' | 'fluidsynth' | null = null;
let fluidSynthInitialized = false;
let cachedSoundfontPath: string | null = null;
let cachedSfzPath: string | null = null;

/**
 * Initialize the export service.
 * Prefers sfizz (SFZ format, best quality) if available,
 * falls back to FluidSynth (SF2 format) otherwise.
 */
export async function initializeExportService(): Promise<void> {
  if (rendererType !== null) {
    return; // Already initialized
  }

  // Check if sfizz is available (Docker container or native install)
  const sfizzAvailable = await isSfizzAvailable();

  if (sfizzAvailable) {
    // Use sfizz for best quality (SFZ + 48kHz 24bit samples)
    cachedSfzPath = process.env.SALAMANDER_SFZ_PATH || getSalamanderSfzPath();
    rendererType = 'sfizz';
    console.log(`Export service initialized with sfizz (SFZ: ${cachedSfzPath})`);
  } else {
    // Fall back to FluidSynth (SF2 format)
    const soundfontPath =
      process.env.SOUNDFONT_PATH ||
      './assets/soundfonts/Salamander-C5-Light.sf2';

    await initializeSynthesizer();
    await loadSoundfont(soundfontPath);
    cachedSoundfontPath = soundfontPath;
    fluidSynthInitialized = true;
    rendererType = 'fluidsynth';
    console.log(`Export service initialized with FluidSynth (SF2: ${soundfontPath})`);
  }
}

/**
 * Render a composition to audio in the specified format.
 * Uses sfizz if available for best quality, otherwise FluidSynth.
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
  if (rendererType === null) {
    await initializeExportService();
  }

  // 1. Convert composition to MIDI
  const midiArrayBuffer = compositionToMidi(composition);
  const midiBuffer = Buffer.from(midiArrayBuffer);

  // 2. Render MIDI to WAV (using best available renderer)
  let wavBuffer: Buffer;

  if (rendererType === 'sfizz' && cachedSfzPath) {
    // Use sfizz for highest quality
    const result = await renderMidiWithSfizz(midiBuffer, {
      sfzPath: cachedSfzPath,
      quality: options.quality,
    });
    wavBuffer = result.buffer;
  } else {
    // Use FluidSynth fallback
    const result = await renderMidiToWav(midiBuffer, {
      quality: options.quality,
      soundfontPath:
        cachedSoundfontPath ||
        process.env.SOUNDFONT_PATH ||
        './assets/soundfonts/Salamander-C5-Light.sf2',
    });
    wavBuffer = result.buffer;
  }

  // 2b. Apply reverb to match frontend preview sound
  // Uses same algorithm as frontend Web Audio API reverb
  wavBuffer = await applyReverbToWav(wavBuffer, {
    decay: 2.0, // Match frontend REVERB_DECAY
    wetMix: 0.15, // Match frontend REVERB_WET_MIX (15% wet)
  });

  // 3. Convert to requested format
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
  return rendererType !== null;
}

/**
 * Get information about the current renderer.
 */
export function getRendererInfo(): {
  type: 'sfizz' | 'fluidsynth' | null;
  path: string | null;
} {
  return {
    type: rendererType,
    path: rendererType === 'sfizz' ? cachedSfzPath : cachedSoundfontPath,
  };
}
