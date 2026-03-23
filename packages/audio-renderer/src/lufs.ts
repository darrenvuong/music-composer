/**
 * ITU-R BS.1770-4 integrated loudness (LUFS) measurement.
 *
 * Implements K-frequency weighting (pre-filter + RLB) and gated
 * block integration for perceptual loudness measurement.
 *
 * Pure TypeScript — no external dependencies.
 */

import { biquadFilter } from './dspUtils';

/**
 * K-weighting filter coefficients for common sample rates.
 *
 * Two cascaded biquad stages:
 * Stage 1: Shelving filter (high-frequency pre-emphasis)
 * Stage 2: High-pass filter (RLB weighting — revised low-frequency B-curve)
 *
 * Coefficients from ITU-R BS.1770-4, Table 1 (48 kHz) and derived for 44.1 kHz.
 */
const K_WEIGHT_COEFFICIENTS: Record<number, {
  stage1: { b: [number, number, number]; a: [number, number] };
  stage2: { b: [number, number, number]; a: [number, number] };
}> = {
  48000: {
    // Stage 1: Pre-filter (shelf)
    stage1: {
      b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
      a: [-1.69065929318241, 0.73248077421585],
    },
    // Stage 2: RLB (revised low-frequency B-curve)
    stage2: {
      b: [1.0, -2.0, 1.0],
      a: [-1.99004745483398, 0.99007225036621],
    },
  },
  44100: {
    // Coefficients derived for 44.1 kHz via bilinear transform
    stage1: {
      b: [1.53090959966442, -2.65116903584444, 1.16907559301494],
      a: [-1.66375011579082, 0.71265590753790],
    },
    stage2: {
      b: [1.0, -2.0, 1.0],
      a: [-1.98916759875797, 0.98919175791989],
    },
  },
};

/** Block duration in seconds for BS.1770-4 integration */
const BLOCK_DURATION_SEC = 0.4; // 400ms
/** Block overlap: 75% (step = 100ms) */
const BLOCK_OVERLAP = 0.75;
/** Absolute gate threshold in LUFS */
const ABSOLUTE_GATE_LUFS = -70;
/** Relative gate threshold in LU (relative to ungated mean) */
const RELATIVE_GATE_LU = -10;

/**
 * Compute integrated loudness in LUFS (Loudness Units relative to Full Scale).
 *
 * Follows ITU-R BS.1770-4:
 * 1. Apply K-frequency weighting to each channel
 * 2. Compute mean square per 400ms block (75% overlap)
 * 3. Apply channel weighting (1.0 for L/R, 1.41 for surround — we only handle stereo/mono)
 * 4. Absolute gating: discard blocks below -70 LUFS
 * 5. Compute ungated mean loudness
 * 6. Relative gating: discard blocks below (ungated mean - 10 LU)
 * 7. Final integrated loudness from remaining blocks
 *
 * @param channels - Per-channel sample arrays (1=mono, 2=stereo)
 * @param sampleRate - Sample rate in Hz (must be 44100 or 48000)
 * @returns Integrated loudness in LUFS, or -Infinity for silence
 */
export function computeIntegratedLufs(
  channels: Float64Array[],
  sampleRate: number,
): number {
  const coeffs = K_WEIGHT_COEFFICIENTS[sampleRate];
  if (!coeffs) {
    // For other sample rates, find nearest supported
    const nearest = sampleRate >= 46050 ? 48000 : 44100;
    return computeIntegratedLufs(channels, nearest);
  }

  const numChannels = channels.length;
  if (numChannels === 0) return -Infinity;

  // Step 1: Apply K-weighting to each channel
  const weighted: Float64Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    const afterStage1 = biquadFilter(channels[ch], coeffs.stage1.b, coeffs.stage1.a);
    const afterStage2 = biquadFilter(afterStage1, coeffs.stage2.b, coeffs.stage2.a);
    weighted.push(afterStage2);
  }

  // Step 2: Compute mean square per block
  const blockSamples = Math.floor(BLOCK_DURATION_SEC * sampleRate);
  const stepSamples = Math.floor(blockSamples * (1 - BLOCK_OVERLAP));
  const numFrames = channels[0].length;

  // Channel weights: 1.0 for all channels in mono/stereo (surround would use 1.41 for Ls/Rs)
  const channelWeights = new Array(numChannels).fill(1.0);

  const blockLoudness: number[] = []; // in LUFS per block

  for (let start = 0; start + blockSamples <= numFrames; start += stepSamples) {
    let sumWeightedMeanSquare = 0;

    for (let ch = 0; ch < numChannels; ch++) {
      let meanSquare = 0;
      for (let i = start; i < start + blockSamples; i++) {
        meanSquare += weighted[ch][i] * weighted[ch][i];
      }
      meanSquare /= blockSamples;
      sumWeightedMeanSquare += channelWeights[ch] * meanSquare;
    }

    const loudness = -0.691 + 10 * Math.log10(sumWeightedMeanSquare || 1e-30);
    blockLoudness.push(loudness);
  }

  if (blockLoudness.length === 0) return -Infinity;

  // Step 3: Absolute gating — discard blocks below -70 LUFS
  const afterAbsoluteGate = blockLoudness.filter(l => l > ABSOLUTE_GATE_LUFS);
  if (afterAbsoluteGate.length === 0) return -Infinity;

  // Step 4: Compute ungated mean (of absolute-gated blocks)
  const ungatedMeanPower = afterAbsoluteGate.reduce(
    (sum, l) => sum + Math.pow(10, l / 10), 0
  ) / afterAbsoluteGate.length;
  const ungatedMeanLufs = 10 * Math.log10(ungatedMeanPower || 1e-30);

  // Step 5: Relative gating — discard blocks below (ungated mean - 10 LU)
  const relativeThreshold = ungatedMeanLufs + RELATIVE_GATE_LU;
  const afterRelativeGate = afterAbsoluteGate.filter(l => l > relativeThreshold);
  if (afterRelativeGate.length === 0) return -Infinity;

  // Step 6: Final integrated loudness
  const gatedMeanPower = afterRelativeGate.reduce(
    (sum, l) => sum + Math.pow(10, l / 10), 0
  ) / afterRelativeGate.length;

  return 10 * Math.log10(gatedMeanPower || 1e-30);
}
