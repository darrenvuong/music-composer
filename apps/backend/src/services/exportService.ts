import { Composition } from 'types';
import { compositionTrackToMidi } from 'midi-exporter';
import { applyVelocityCurve } from 'music-engine/velocityCurve';
import {
  convertWavToMp3,
  renderMidiWithSfizz,
  isSfizzAvailable,
  resolveInstrumentSfzPath,
  getBackendInstrumentMapping,
  mixWavStems,
  applyGainToWav,
  applyReverbToWav,
  lufsNormalizeWav,
  applyHighShelfToWav,
  computeTimePanEnvelope,
  applyStereoPanEnvelope,
  extractVolumeExpressionEnvelope,
  applyGainEnvelope,
  REVERB_DECAY,
  REVERB_WET_MIX,
  RELEASE_TAIL_SECONDS,
  DEFAULT_VELOCITY_CURVE,
  HIGH_SHELF_GAIN_DB,
  HIGH_SHELF_FREQUENCY,
  FINAL_LOUDNESS_BOOST,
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
 * 1. Generate per-track MIDI (strip CC7/CC11, velocity curve, CC67 passed to sfizz)
 * 2. Render each track with its instrument-specific SFZ via sfizz
 * 3. Apply per-instrument gain normalization
 * 4. Apply time-varying stereo pan envelope
 * 5. Apply post-render CC7/CC11 gain envelopes
 * 6. Apply per-stem reverb
 * 7. Mix all stems with ffmpeg amix (normalize=0)
 * 8. Apply high shelf EQ (configurable brightness, default +2 dB at 4 kHz)
 * 9. LUFS normalization (-9 LUFS target, 0 dBTP limit)
 * 10. Final loudness boost to match frontend playback level
 * 11. Convert to requested format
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

  const tempo = composition.tempo || 120;

  // 1-4. Render each track as a WAV stem with its own single-track MIDI
  const stems: Buffer[] = [];
  for (let i = 0; i < composition.tracks.length; i++) {
    const track = composition.tracks[i];
    const instrumentId = track.instrumentId || 'piano';
    const mapping = getBackendInstrumentMapping(instrumentId);

    // Resolve full SFZ path for this instrument
    const sfzPath = resolveInstrumentSfzPath(instrumentId, soundfontsDir);

    // Generate a standalone MIDI file with:
    // - stripCC: remove CC7/CC11 so sfizz doesn't apply them as linear gain
    // - CC67 (soft pedal) passed through for sfizz native handling
    // - velocity curve: match frontend's square curve for consistent dynamics
    const trackMidiBuffer = Buffer.from(
      compositionTrackToMidi(composition, i, {
        releaseTailSeconds: RELEASE_TAIL_SECONDS,
        stripCC: [7, 11],
        velocityTransform: (v) => applyVelocityCurve(v, DEFAULT_VELOCITY_CURVE),
      })
    );

    console.log(`[export] Track ${i}: ${instrumentId} -> ${mapping.library}`);

    const result = await renderMidiWithSfizz(trackMidiBuffer, {
      sfzPath,
      quality: options.quality,
    });

    // 3. Apply per-instrument gain normalization
    let wavBuffer = result.buffer;
    if (mapping.gain !== 1.0) {
      wavBuffer = await applyGainToWav(wavBuffer, mapping.gain);
    }

    // 4. Apply time-varying stereo pan envelope
    const panEnvelope = computeTimePanEnvelope(
      track,
      composition.timeSignature || { numerator: 4, denominator: 4 },
      tempo,
    );
    wavBuffer = await applyStereoPanEnvelope(wavBuffer, panEnvelope);

    // 5. Apply post-render gain envelopes from CC7/CC11 + hairpins
    const trackVolumeEvents = track.volumeEvents ?? (i === 0 ? composition.volumeEvents : undefined);
    const trackHairpinEvents = i === 0 ? composition.hairpinEvents : undefined;

    const volumeEnvelope = extractVolumeExpressionEnvelope(
      trackVolumeEvents, trackHairpinEvents, tempo
    );

    if (volumeEnvelope.length > 0) {
      wavBuffer = await applyGainEnvelope(wavBuffer, volumeEnvelope);
    }

    // 6. Apply per-stem reverb
    wavBuffer = await applyReverbToWav(wavBuffer, { decay: REVERB_DECAY, wetMix: REVERB_WET_MIX });

    stems.push(wavBuffer);
  }

  // 7. Mix all stems
  let mixedWav = await mixWavStems(stems);

  // 8. Apply high shelf EQ (0 dB = no-op; dial up for brightness)
  mixedWav = await applyHighShelfToWav(mixedWav, HIGH_SHELF_GAIN_DB, HIGH_SHELF_FREQUENCY);

  // 9. LUFS-normalize to target loudness with true peak limit
  mixedWav = await lufsNormalizeWav(mixedWav);

  // 10. Final loudness boost to match frontend playback level
  mixedWav = await applyGainToWav(mixedWav, FINAL_LOUDNESS_BOOST);

  // 11. Convert to requested format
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
