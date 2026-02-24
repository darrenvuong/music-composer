import { Composition } from 'types';
import { compositionToMultiTrackMidi } from 'midi-exporter';
import {
  convertWavToMp3,
  renderMidiWithSfizz,
  isSfizzAvailable,
  resolveInstrumentSfzPath,
  getBackendInstrumentMapping,
  mixWavStems,
  applyGainToWav,
  applyReverbToWav,
  peakNormalizeWav,
  REVERB_DECAY,
  REVERB_WET_MIX,
  type AudioQuality,
} from 'audio-renderer';

export type AudioFormat = 'mp3' | 'wav';

export const VALID_FORMATS: readonly AudioFormat[] = ['mp3', 'wav'] as const;

const CONTENT_TYPES: Record<AudioFormat, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
};

export interface ExportOptions {
  format: AudioFormat;
  quality: AudioQuality;
}

export interface ExportResult {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

/**
 * Sanitize a composition title for use as a filename.
 */
export function sanitizeFilename(title: string, extension: string): string {
  const sanitized = title
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 50);
  return `${sanitized || 'composition'}.${extension}`;
}

// Renderer state
let initialized = false;
let soundfontsDir: string | null = null;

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

  soundfontsDir = process.env.SOUNDFONTS_DIR || './soundfonts';
  initialized = true;
  console.log(`Export service initialized with sfizz (soundfonts: ${soundfontsDir})`);
}

/**
 * Render a composition to audio in the specified format.
 * Uses sfizz for high-quality per-instrument rendering.
 *
 * Pipeline:
 * 1. Generate multi-track MIDI (one track per composition track)
 * 2. Render each track with its instrument-specific SFZ via sfizz
 * 3. Apply per-instrument gain normalization
 * 4. Mix all stems with ffmpeg amix (normalize=0)
 * 5. Apply reverb and peak normalization
 * 6. Convert to requested format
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

  if (!soundfontsDir) {
    throw new Error('Export service not initialized');
  }

  // 1. Generate multi-track MIDI
  const midiArrayBuffer = compositionToMultiTrackMidi(composition);
  const midiBuffer = Buffer.from(midiArrayBuffer);

  // 2. Render each track as a WAV stem with its instrument-specific SFZ
  const stems: Buffer[] = [];
  for (let i = 0; i < composition.tracks.length; i++) {
    const track = composition.tracks[i];
    const instrumentId = track.instrumentId || 'piano';
    const mapping = getBackendInstrumentMapping(instrumentId);

    // Resolve full SFZ path for this instrument
    const sfzPath = resolveInstrumentSfzPath(instrumentId, soundfontsDir);

    // sfizz track number: composition track i -> MIDI track i+1 in file (0-indexed)
    // but sfizz -t is 1-indexed: meta track = 1, first note track = 2
    // So composition track i -> sfizz track i + 2
    const sfizzTrackNumber = i + 2;

    console.log(`[export] Track ${i}: ${instrumentId} -> ${mapping.library} (sfizz track ${sfizzTrackNumber})`);

    const result = await renderMidiWithSfizz(midiBuffer, {
      sfzPath,
      quality: options.quality,
      trackNumber: sfizzTrackNumber,
    });

    // Apply per-instrument gain normalization
    let wavBuffer = result.buffer;
    if (mapping.gain !== 1.0) {
      wavBuffer = await applyGainToWav(wavBuffer, mapping.gain);
    }

    stems.push(wavBuffer);
  }

  // 3. Mix all stems
  let mixedWav = await mixWavStems(stems);

  // 4. Apply reverb using ffmpeg (fast native processing)
  mixedWav = await applyReverbToWav(mixedWav, { decay: REVERB_DECAY, wetMix: REVERB_WET_MIX });

  // 5. Peak-normalize to -1 dBFS (constant linear gain, no dynamic compression)
  mixedWav = await peakNormalizeWav(mixedWav);

  // 6. Convert to requested format
  const finalBuffer = options.format === 'mp3'
    ? await convertWavToMp3(mixedWav, options.quality)
    : mixedWav;
  const contentType = CONTENT_TYPES[options.format];

  const filename = sanitizeFilename(composition.title, options.format);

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
  soundfontsDir: string | null;
} {
  return {
    type: 'sfizz',
    soundfontsDir,
  };
}
