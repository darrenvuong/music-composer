/**
 * Backend pipeline replication with intermediate stage capture.
 *
 * Each stage produces a WAV buffer + metrics JSON, enabling precise
 * identification of where quality issues are introduced.
 *
 * Pipeline stages (matching exportService.ts):
 *   1. sfizz render (raw per-track WAV)
 *   2. per-instrument gain
 *   3. stereo pan envelope
 *   4. CC7/CC11 gain envelopes
 *   5. per-stem reverb
 *   6. mix (all stems combined)
 *   7. high shelf EQ
 *   8. LUFS normalization
 *   9. final loudness boost
 */

import * as fs from 'fs';
import * as path from 'path';
import type { Composition } from '../../packages/types/src';
import { compositionTrackToMidi } from '../../packages/midi-exporter/src/MidiExporter';
import { applyVelocityCurve } from '../../packages/music-engine/src/velocityCurve';
import {
  renderMidiWithSfizz,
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
  analyzeAudio,
  metricsToJson,
  REVERB_DECAY,
  REVERB_WET_MIX,
  RELEASE_TAIL_SECONDS,
  DEFAULT_VELOCITY_CURVE,
  HIGH_SHELF_GAIN_DB,
  HIGH_SHELF_FREQUENCY,
  FINAL_LOUDNESS_BOOST,
} from '../../packages/audio-renderer/src';

export const STAGE_NAMES = [
  'sfizz-raw',
  'gain',
  'pan',
  'volume-cc',
  'reverb',
  'mix',
  'high-shelf',
  'lufs-norm',
  'loudness-boost',
] as const;

export type StageName = (typeof STAGE_NAMES)[number];

export interface StageOutput {
  stage: StageName;
  wavBuffer: Buffer;
  metricsJson: string;
}

export interface RenderOutput {
  compositionName: string;
  finalWav: Buffer;
  finalMetrics: string;
  intermediates: StageOutput[];
}

/**
 * Render a composition through the full backend pipeline.
 *
 * @param composition - The composition to render
 * @param soundfontsDir - Path to soundfonts directory
 * @param captureIntermediates - Whether to capture WAV/metrics at each stage
 */
export async function renderWithPipeline(
  composition: Composition,
  soundfontsDir: string,
  captureIntermediates: boolean = false,
): Promise<RenderOutput> {
  const tempo = composition.tempo || 120;
  const intermediates: StageOutput[] = [];

  function capture(stage: StageName, wavBuffer: Buffer): void {
    if (!captureIntermediates) return;
    const metrics = analyzeAudio(wavBuffer);
    intermediates.push({
      stage,
      wavBuffer,
      metricsJson: metricsToJson(metrics),
    });
  }

  // Per-track rendering (stages 1-5)
  const stems: Buffer[] = [];
  for (let i = 0; i < composition.tracks.length; i++) {
    const track = composition.tracks[i];
    const instrumentId = track.instrumentId || 'piano';
    const mapping = getBackendInstrumentMapping(instrumentId);
    const sfzPath = resolveInstrumentSfzPath(instrumentId, soundfontsDir);

    // 1. Generate MIDI + render with sfizz
    const trackMidiBuffer = Buffer.from(
      compositionTrackToMidi(composition, i, {
        releaseTailSeconds: RELEASE_TAIL_SECONDS,
        stripCC: [7, 11],
        velocityTransform: (v) => applyVelocityCurve(v, DEFAULT_VELOCITY_CURVE),
      })
    );

    const result = await renderMidiWithSfizz(trackMidiBuffer, {
      sfzPath,
      quality: 'high',
    });

    let wavBuffer = result.buffer;
    if (captureIntermediates) {
      capture('sfizz-raw', wavBuffer);
    }

    // 2. Per-instrument gain
    if (mapping.gain !== 1.0) {
      wavBuffer = await applyGainToWav(wavBuffer, mapping.gain);
    }
    if (captureIntermediates) {
      capture('gain', wavBuffer);
    }

    // 3. Stereo pan envelope
    const panEnvelope = computeTimePanEnvelope(
      track,
      composition.timeSignature || { numerator: 4, denominator: 4 },
      tempo,
    );
    wavBuffer = await applyStereoPanEnvelope(wavBuffer, panEnvelope);
    if (captureIntermediates) {
      capture('pan', wavBuffer);
    }

    // 4. CC7/CC11 gain envelopes
    const trackVolumeEvents = track.volumeEvents ?? (i === 0 ? composition.volumeEvents : undefined);
    const trackHairpinEvents = i === 0 ? composition.hairpinEvents : undefined;

    const volumeEnvelope = extractVolumeExpressionEnvelope(
      trackVolumeEvents, trackHairpinEvents, tempo
    );

    if (volumeEnvelope.length > 0) {
      wavBuffer = await applyGainEnvelope(wavBuffer, volumeEnvelope);
    }
    if (captureIntermediates) {
      capture('volume-cc', wavBuffer);
    }

    // 5. Per-stem reverb
    wavBuffer = await applyReverbToWav(wavBuffer, { decay: REVERB_DECAY, wetMix: REVERB_WET_MIX });
    if (captureIntermediates) {
      capture('reverb', wavBuffer);
    }

    stems.push(wavBuffer);
  }

  // 6. Mix all stems
  let mixedWav = await mixWavStems(stems);
  capture('mix', mixedWav);

  // 7. High shelf EQ
  mixedWav = await applyHighShelfToWav(mixedWav, HIGH_SHELF_GAIN_DB, HIGH_SHELF_FREQUENCY);
  capture('high-shelf', mixedWav);

  // 8. LUFS normalization
  mixedWav = await lufsNormalizeWav(mixedWav);
  capture('lufs-norm', mixedWav);

  // 9. Final loudness boost
  mixedWav = await applyGainToWav(mixedWav, FINAL_LOUDNESS_BOOST);
  capture('loudness-boost', mixedWav);

  const finalMetrics = metricsToJson(analyzeAudio(mixedWav));

  return {
    compositionName: composition.title,
    finalWav: mixedWav,
    finalMetrics,
    intermediates,
  };
}

/**
 * Save render output to disk.
 */
export function saveRenderOutput(
  output: RenderOutput,
  outputDir: string,
  slug: string,
  saveIntermediates: boolean,
): void {
  const compDir = path.join(outputDir, slug);
  fs.mkdirSync(compDir, { recursive: true });

  // Final output
  fs.writeFileSync(path.join(compDir, `${slug}.wav`), output.finalWav);
  fs.writeFileSync(path.join(compDir, `${slug}-metrics.json`), output.finalMetrics);

  // Intermediates
  if (saveIntermediates && output.intermediates.length > 0) {
    const intDir = path.join(compDir, 'intermediates');
    fs.mkdirSync(intDir, { recursive: true });

    for (let i = 0; i < output.intermediates.length; i++) {
      const inter = output.intermediates[i];
      const prefix = String(i).padStart(2, '0');
      fs.writeFileSync(
        path.join(intDir, `${prefix}-${inter.stage}.wav`),
        inter.wavBuffer,
      );
      fs.writeFileSync(
        path.join(intDir, `${prefix}-${inter.stage}-metrics.json`),
        inter.metricsJson,
      );
    }
  }
}
