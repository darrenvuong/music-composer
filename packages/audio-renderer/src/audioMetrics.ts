/**
 * Audio quality metrics pipeline for automated WAV analysis.
 *
 * Computes objective metrics from rendered WAV audio without human listening:
 * clipping, peak/RMS levels, dynamic range, spectral centroid/rolloff,
 * silence detection, and onset count.
 *
 * Entry point: analyzeAudio(wavBuffer) -> AudioMetrics
 */

import { parseWav, type WavData } from './wavParser';
import { fft, magnitudeSpectrum, zeroPadToPowerOf2 } from './fft';

export interface AudioMetricsOptions {
  /** Threshold in dBFS for silence detection (default: -60) */
  silenceThresholdDb?: number;
  /** Minimum silence duration in seconds to report (default: 0.1) */
  minSilenceDurationSec?: number;
  /** FFT window size for spectral analysis (default: 4096) */
  fftSize?: number;
  /** Onset detection sensitivity (default: 1.5 = ratio of energy increase) */
  onsetSensitivity?: number;
}

export interface SilenceRegion {
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface AudioMetrics {
  /** Total duration of the audio in seconds */
  durationSec: number;
  /** Sample rate in Hz */
  sampleRate: number;
  /** Number of channels */
  numChannels: number;

  // --- Level metrics ---
  /** Percentage of samples at or exceeding +/-1.0 (0-100) */
  clippingPercent: number;
  /** Number of clipped samples */
  clippedSampleCount: number;
  /** Peak sample value in dBFS (0 dBFS = full scale) */
  peakDbfs: number;
  /** RMS level in dBFS */
  rmsDbfs: number;
  /** Dynamic range: peak - RMS in dB */
  dynamicRangeDb: number;

  // --- Spectral metrics ---
  /** Spectral centroid in Hz (weighted mean frequency -- brightness indicator) */
  spectralCentroidHz: number;
  /** Spectral rolloff in Hz (frequency below which 85% of energy lies) */
  spectralRolloffHz: number;

  // --- Temporal metrics ---
  /** Detected silence regions where audio drops below threshold */
  silenceRegions: SilenceRegion[];
  /** Total silence duration in seconds */
  totalSilenceSec: number;
  /** Estimated note onset count (transient detection) */
  onsetCount: number;
}

const DEFAULT_OPTIONS: Required<AudioMetricsOptions> = {
  silenceThresholdDb: -60,
  minSilenceDurationSec: 0.1,
  fftSize: 4096,
  onsetSensitivity: 1.5,
};

const SILENCE_DB = -120;

/**
 * Analyze a WAV audio buffer and compute quality metrics.
 */
export function analyzeAudio(wavBuffer: Buffer, options?: AudioMetricsOptions): AudioMetrics {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const wav = parseWav(wavBuffer);

  // Step 1: Mono mixdown
  const mono = mixToMono(wav);

  // Step 2: Level metrics
  const { clippingPercent, clippedSampleCount } = computeClipping(mono);
  const peakDbfs = computePeakDbfs(mono);
  const rmsDbfs = computeRmsDbfs(mono);
  const dynamicRangeDb = peakDbfs - rmsDbfs;

  // Step 3: Spectral metrics
  const { centroidHz, rolloffHz } = computeSpectralMetrics(mono, wav.sampleRate, opts.fftSize);

  // Step 4: Temporal metrics
  const silenceRegions = detectSilence(
    mono,
    wav.sampleRate,
    opts.silenceThresholdDb,
    opts.minSilenceDurationSec
  );
  const totalSilenceSec = silenceRegions.reduce((sum, r) => sum + r.durationSec, 0);
  const onsetCount = detectOnsets(mono, wav.sampleRate, opts.fftSize, opts.onsetSensitivity);

  return {
    durationSec: wav.durationSec,
    sampleRate: wav.sampleRate,
    numChannels: wav.numChannels,
    clippingPercent,
    clippedSampleCount,
    peakDbfs,
    rmsDbfs,
    dynamicRangeDb,
    spectralCentroidHz: centroidHz,
    spectralRolloffHz: rolloffHz,
    silenceRegions,
    totalSilenceSec,
    onsetCount,
  };
}

/**
 * Convert AudioMetrics to pretty-printed JSON string for CI artifacts.
 */
export function metricsToJson(metrics: AudioMetrics): string {
  return JSON.stringify(metrics, null, 2);
}

// --- Internal helpers ---

/**
 * Mix multi-channel audio to mono by averaging channels.
 */
function mixToMono(wav: WavData): Float64Array {
  if (wav.numChannels === 1) {
    return wav.channels[0];
  }

  const mono = new Float64Array(wav.numFrames);
  for (let i = 0; i < wav.numFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < wav.numChannels; ch++) {
      sum += wav.channels[ch][i];
    }
    mono[i] = sum / wav.numChannels;
  }
  return mono;
}

/**
 * Detect clipping: samples at or exceeding +/-1.0 (with small float tolerance).
 */
function computeClipping(samples: Float64Array): { clippingPercent: number; clippedSampleCount: number } {
  const threshold = 0.9999;
  let clippedCount = 0;

  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) >= threshold) {
      clippedCount++;
    }
  }

  return {
    clippingPercent: samples.length > 0 ? (clippedCount / samples.length) * 100 : 0,
    clippedSampleCount: clippedCount,
  };
}

/**
 * Compute peak level in dBFS.
 */
function computePeakDbfs(samples: Float64Array): number {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > maxAbs) {
      maxAbs = abs;
    }
  }

  if (maxAbs === 0) {
    return SILENCE_DB;
  }

  return 20 * Math.log10(maxAbs);
}

/**
 * Compute RMS level in dBFS.
 */
function computeRmsDbfs(samples: Float64Array): number {
  if (samples.length === 0) {
    return SILENCE_DB;
  }

  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSquares += samples[i] * samples[i];
  }

  const rms = Math.sqrt(sumSquares / samples.length);

  if (rms === 0) {
    return SILENCE_DB;
  }

  return 20 * Math.log10(rms);
}

/**
 * Compute spectral centroid and rolloff using windowed FFT.
 */
function computeSpectralMetrics(
  mono: Float64Array,
  sampleRate: number,
  fftSize: number
): { centroidHz: number; rolloffHz: number } {
  const hop = Math.floor(fftSize / 2);
  let totalCentroid = 0;
  let totalRolloff = 0;
  let windowCount = 0;

  for (let start = 0; start + fftSize <= mono.length; start += hop) {
    // Extract window
    const window = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      // Apply Hann window to reduce spectral leakage
      const hannCoeff = 0.5 * (1 - Math.cos(2 * Math.PI * i / (fftSize - 1)));
      window[i] = mono[start + i] * hannCoeff;
    }

    const [real, imag] = fft(window);
    const mags = magnitudeSpectrum(real, imag);

    // Spectral centroid: weighted mean of frequencies
    let magSum = 0;
    let weightedSum = 0;
    for (let k = 0; k < mags.length; k++) {
      const freq = k * sampleRate / fftSize;
      weightedSum += freq * mags[k];
      magSum += mags[k];
    }
    const centroid = magSum > 0 ? weightedSum / magSum : 0;

    // Spectral rolloff: frequency below which 85% of energy lies
    const totalEnergy = magSum;
    const rolloffThreshold = totalEnergy * 0.85;
    let cumulativeEnergy = 0;
    let rolloffFreq = 0;
    for (let k = 0; k < mags.length; k++) {
      cumulativeEnergy += mags[k];
      if (cumulativeEnergy >= rolloffThreshold) {
        rolloffFreq = k * sampleRate / fftSize;
        break;
      }
    }

    totalCentroid += centroid;
    totalRolloff += rolloffFreq;
    windowCount++;
  }

  // Handle signals shorter than fftSize
  if (windowCount === 0) {
    const paddedSignal = zeroPadToPowerOf2(mono);
    const paddedSize = paddedSignal.length;
    const [real, imag] = fft(paddedSignal);
    const mags = magnitudeSpectrum(real, imag);

    let magSum = 0;
    let weightedSum = 0;
    for (let k = 0; k < mags.length; k++) {
      const freq = k * sampleRate / paddedSize;
      weightedSum += freq * mags[k];
      magSum += mags[k];
    }
    const centroid = magSum > 0 ? weightedSum / magSum : 0;

    const totalEnergy = magSum;
    const rolloffThreshold = totalEnergy * 0.85;
    let cumulativeEnergy = 0;
    let rolloffFreq = 0;
    for (let k = 0; k < mags.length; k++) {
      cumulativeEnergy += mags[k];
      if (cumulativeEnergy >= rolloffThreshold) {
        rolloffFreq = k * sampleRate / paddedSize;
        break;
      }
    }

    return { centroidHz: centroid, rolloffHz: rolloffFreq };
  }

  return {
    centroidHz: totalCentroid / windowCount,
    rolloffHz: totalRolloff / windowCount,
  };
}

/**
 * Detect silence regions where audio drops below a threshold.
 * Uses a sliding window (10ms) for RMS computation.
 */
function detectSilence(
  mono: Float64Array,
  sampleRate: number,
  thresholdDb: number,
  minDurationSec: number
): SilenceRegion[] {
  const windowSize = Math.floor(sampleRate * 0.01); // 10ms window
  if (windowSize === 0 || mono.length < windowSize) {
    return [];
  }

  const thresholdLinear = Math.pow(10, thresholdDb / 20);
  const regions: SilenceRegion[] = [];

  let silenceStart = -1;

  for (let i = 0; i + windowSize <= mono.length; i += windowSize) {
    // Compute RMS for this window
    let sumSq = 0;
    for (let j = 0; j < windowSize; j++) {
      sumSq += mono[i + j] * mono[i + j];
    }
    const rms = Math.sqrt(sumSq / windowSize);

    const isSilent = rms < thresholdLinear;
    const timeSec = i / sampleRate;

    if (isSilent && silenceStart < 0) {
      silenceStart = timeSec;
    } else if (!isSilent && silenceStart >= 0) {
      const duration = timeSec - silenceStart;
      if (duration >= minDurationSec) {
        regions.push({
          startSec: silenceStart,
          endSec: timeSec,
          durationSec: duration,
        });
      }
      silenceStart = -1;
    }
  }

  // Handle trailing silence
  if (silenceStart >= 0) {
    const endTime = mono.length / sampleRate;
    const duration = endTime - silenceStart;
    if (duration >= minDurationSec) {
      regions.push({
        startSec: silenceStart,
        endSec: endTime,
        durationSec: duration,
      });
    }
  }

  return regions;
}

/**
 * Detect note onsets via spectral flux.
 * Computes sum of positive differences between consecutive magnitude spectra.
 * Onsets where flux exceeds mean + sensitivity * stddev.
 */
function detectOnsets(
  mono: Float64Array,
  sampleRate: number,
  fftSize: number,
  sensitivity: number
): number {
  const hop = Math.floor(fftSize / 2);
  const fluxValues: number[] = [];
  let prevMags: Float64Array | null = null;

  for (let start = 0; start + fftSize <= mono.length; start += hop) {
    const window = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      const hannCoeff = 0.5 * (1 - Math.cos(2 * Math.PI * i / (fftSize - 1)));
      window[i] = mono[start + i] * hannCoeff;
    }

    const [real, imag] = fft(window);
    const mags = magnitudeSpectrum(real, imag);

    if (prevMags !== null) {
      // Spectral flux: sum of positive magnitude differences (half-wave rectified)
      let flux = 0;
      for (let k = 0; k < mags.length; k++) {
        const diff = mags[k] - prevMags[k];
        if (diff > 0) {
          flux += diff;
        }
      }
      fluxValues.push(flux);
    }

    prevMags = mags;
  }

  if (fluxValues.length === 0) {
    return 0;
  }

  // Compute mean and stddev of flux
  let sum = 0;
  for (const f of fluxValues) {
    sum += f;
  }
  const mean = sum / fluxValues.length;

  let varSum = 0;
  for (const f of fluxValues) {
    varSum += (f - mean) * (f - mean);
  }
  const stddev = Math.sqrt(varSum / fluxValues.length);

  // Threshold: mean + sensitivity * stddev
  const threshold = mean + sensitivity * stddev;

  // Count peaks above threshold (with minimum spacing to avoid double counting)
  const minSpacingFrames = Math.max(1, Math.floor(sampleRate / (hop * 10))); // ~100ms minimum spacing
  let onsetCount = 0;
  let lastOnset = -minSpacingFrames;

  for (let i = 0; i < fluxValues.length; i++) {
    if (fluxValues[i] > threshold && (i - lastOnset) >= minSpacingFrames) {
      onsetCount++;
      lastOnset = i;
    }
  }

  return onsetCount;
}
