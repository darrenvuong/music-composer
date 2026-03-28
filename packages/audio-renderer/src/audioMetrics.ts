/**
 * Audio quality metrics pipeline for automated WAV analysis.
 *
 * Computes objective metrics from rendered WAV audio without human listening:
 * clipping, peak/RMS levels, dynamic range, spectral centroid/rolloff,
 * silence detection, onset count, LUFS, spectral flatness, per-band energy,
 * spectral contrast, frequency response, stereo width, attack times, and HNR.
 *
 * Entry point: analyzeAudio(wavBuffer) -> AudioMetrics
 */

import { parseWav, type WavData } from './wavParser';
import { fft, magnitudeSpectrum, zeroPadToPowerOf2 } from './fft';
import { pearsonCorrelation, geometricMean, detectPitchPeriod } from './dspUtils';
import { computeIntegratedLufs } from './lufs';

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

/** Frequency response point (magnitude at a given frequency) */
export interface FrequencyResponsePoint {
  freqHz: number;
  magnitudeDb: number;
}

/** Spectral flux point (rate of spectral change at a given time) */
export interface SpectralFluxPoint {
  timeSec: number;
  flux: number;
}

/** Standard frequency bands for per-band analysis */
export const FREQUENCY_BANDS = {
  'sub-bass':   [20, 60],
  'bass':       [60, 250],
  'low-mid':    [250, 2000],
  'high-mid':   [2000, 4000],
  'presence':   [4000, 6000],
  'brilliance': [6000, 20000],
} as const;

export type FrequencyBand = keyof typeof FREQUENCY_BANDS;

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
  /** Crest factor: peak / RMS (linear ratio). Sine = 1.414, compressed < 1.2 */
  crestFactor: number;

  // --- Loudness ---
  /** Integrated loudness in LUFS (ITU-R BS.1770-4, K-weighted, gated) */
  integratedLufs: number;

  // --- Spectral metrics ---
  /** Spectral centroid in Hz (weighted mean frequency -- brightness indicator) */
  spectralCentroidHz: number;
  /** Spectral rolloff in Hz (frequency below which 85% of energy lies) */
  spectralRolloffHz: number;
  /** Spectral flatness (0 = pure tone, 1 = white noise) */
  spectralFlatness: number;
  /** Per-band energy distribution in dB relative to total energy */
  bandEnergy: Record<FrequencyBand, number>;
  /** Per-band spectral contrast (peak-to-valley magnitude ratio in dB) */
  spectralContrast: Record<FrequencyBand, number>;
  /** Average frequency response curve (~256 points) */
  frequencyResponse: FrequencyResponsePoint[];

  // --- Temporal metrics ---
  /** Detected silence regions where audio drops below threshold */
  silenceRegions: SilenceRegion[];
  /** Total silence duration in seconds */
  totalSilenceSec: number;
  /** Estimated note onset count (transient detection) */
  onsetCount: number;
  /** Spectral flux time series (subsample of ~100 points) */
  spectralFlux: SpectralFluxPoint[];
  /** Average attack time in milliseconds (onset to peak) */
  averageAttackMs: number;
  /** Individual attack times in milliseconds */
  attackTimes: number[];

  // --- Stereo metrics ---
  /** L/R channel correlation: 1.0 = mono, 0 = decorrelated, -1 = inverted */
  stereoCorrelation: number;
  /** Stereo width: 1 - |correlation|. 0 = mono, 1 = fully wide */
  stereoWidth: number;

  // --- Quality metrics ---
  /** Harmonic-to-noise ratio in dB. Higher = cleaner signal */
  harmonicToNoiseRatio: number;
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
  const { peakDbfs, peakLinear } = computePeakDbfs(mono);
  const { rmsDbfs, rmsLinear } = computeRmsDbfs(mono);
  const dynamicRangeDb = peakDbfs - rmsDbfs;
  const crestFactor = rmsLinear > 0 ? peakLinear / rmsLinear : 0;

  // Step 3: LUFS
  const integratedLufs = computeIntegratedLufs(wav.channels, wav.sampleRate);

  // Step 4: Spectral metrics (extended — computes all spectral features in one FFT pass)
  const spectralResults = computeAllSpectralMetrics(mono, wav.sampleRate, opts.fftSize, opts.onsetSensitivity);

  // Step 5: Temporal metrics
  const silenceRegions = detectSilence(
    mono,
    wav.sampleRate,
    opts.silenceThresholdDb,
    opts.minSilenceDurationSec
  );
  const totalSilenceSec = silenceRegions.reduce((sum, r) => sum + r.durationSec, 0);

  // Step 6: Attack times (from onset positions)
  const { averageAttackMs, attackTimes } = computeAttackTimes(
    mono, wav.sampleRate, spectralResults.onsetPositions
  );

  // Step 7: Stereo metrics
  const { stereoCorrelation, stereoWidth } = computeStereoMetrics(wav);

  // Step 8: Harmonic-to-noise ratio
  const harmonicToNoiseRatio = computeHNR(mono, wav.sampleRate);

  return {
    durationSec: wav.durationSec,
    sampleRate: wav.sampleRate,
    numChannels: wav.numChannels,
    clippingPercent,
    clippedSampleCount,
    peakDbfs,
    rmsDbfs,
    dynamicRangeDb,
    crestFactor,
    integratedLufs,
    spectralCentroidHz: spectralResults.centroidHz,
    spectralRolloffHz: spectralResults.rolloffHz,
    spectralFlatness: spectralResults.flatness,
    bandEnergy: spectralResults.bandEnergy,
    spectralContrast: spectralResults.spectralContrast,
    frequencyResponse: spectralResults.frequencyResponse,
    silenceRegions,
    totalSilenceSec,
    onsetCount: spectralResults.onsetCount,
    spectralFlux: spectralResults.spectralFlux,
    averageAttackMs,
    attackTimes,
    stereoCorrelation,
    stereoWidth,
    harmonicToNoiseRatio,
  };
}

/**
 * Convert AudioMetrics to pretty-printed JSON string for CI artifacts.
 */
export function metricsToJson(metrics: AudioMetrics): string {
  return JSON.stringify(metrics, null, 2);
}

// --- Internal helpers ---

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

function computePeakDbfs(samples: Float64Array): { peakDbfs: number; peakLinear: number } {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > maxAbs) maxAbs = abs;
  }

  return {
    peakDbfs: maxAbs === 0 ? SILENCE_DB : 20 * Math.log10(maxAbs),
    peakLinear: maxAbs,
  };
}

function computeRmsDbfs(samples: Float64Array): { rmsDbfs: number; rmsLinear: number } {
  if (samples.length === 0) return { rmsDbfs: SILENCE_DB, rmsLinear: 0 };

  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSquares += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSquares / samples.length);

  return {
    rmsDbfs: rms === 0 ? SILENCE_DB : 20 * Math.log10(rms),
    rmsLinear: rms,
  };
}

/**
 * Unified spectral analysis — single FFT pass extracts all spectral metrics.
 */
function computeAllSpectralMetrics(
  mono: Float64Array,
  sampleRate: number,
  fftSize: number,
  onsetSensitivity: number,
): {
  centroidHz: number;
  rolloffHz: number;
  flatness: number;
  bandEnergy: Record<FrequencyBand, number>;
  spectralContrast: Record<FrequencyBand, number>;
  frequencyResponse: FrequencyResponsePoint[];
  onsetCount: number;
  onsetPositions: number[];
  spectralFlux: SpectralFluxPoint[];
} {
  const hop = Math.floor(fftSize / 2);
  const halfN = Math.floor(fftSize / 2) + 1;

  // Accumulators
  let totalCentroid = 0;
  let totalRolloff = 0;
  let totalFlatness = 0;
  let windowCount = 0;

  // For frequency response: accumulate magnitude across all windows
  const magAccumulator = new Float64Array(halfN);

  // Per-band energy accumulators
  const bandNames = Object.keys(FREQUENCY_BANDS) as FrequencyBand[];
  const bandEnergyAccum: Record<FrequencyBand, number> = {} as any;
  const bandPeaks: Record<FrequencyBand, number[]> = {} as any;
  const bandValleys: Record<FrequencyBand, number[]> = {} as any;
  for (const band of bandNames) {
    bandEnergyAccum[band] = 0;
    bandPeaks[band] = [];
    bandValleys[band] = [];
  }
  let totalEnergy = 0;

  // Spectral flux
  const allFluxValues: number[] = [];
  const allFluxTimes: number[] = [];
  let prevMags: Float64Array | null = null;

  for (let start = 0; start + fftSize <= mono.length; start += hop) {
    // Hann window
    const window = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      const hannCoeff = 0.5 * (1 - Math.cos(2 * Math.PI * i / (fftSize - 1)));
      window[i] = mono[start + i] * hannCoeff;
    }

    const [real, imag] = fft(window);
    const mags = magnitudeSpectrum(real, imag);

    // Accumulate magnitude for frequency response
    for (let k = 0; k < halfN; k++) {
      magAccumulator[k] += mags[k];
    }

    // Spectral centroid + rolloff
    let magSum = 0;
    let weightedSum = 0;
    for (let k = 0; k < mags.length; k++) {
      const freq = k * sampleRate / fftSize;
      weightedSum += freq * mags[k];
      magSum += mags[k];
    }

    // Skip silent/near-silent windows for centroid, rolloff, and flatness
    // to avoid dragging averages toward 0 Hz with noise-floor data
    const isSilentWindow = magSum < 1e-6;

    if (!isSilentWindow) {
      totalCentroid += weightedSum / magSum;

      // Rolloff (85%)
      const rolloffThreshold = magSum * 0.85;
      let cumulativeEnergy = 0;
      let rolloffFreq = 0;
      for (let k = 0; k < mags.length; k++) {
        cumulativeEnergy += mags[k];
        if (cumulativeEnergy >= rolloffThreshold) {
          rolloffFreq = k * sampleRate / fftSize;
          break;
        }
      }
      totalRolloff += rolloffFreq;

      // Spectral flatness (geometric mean / arithmetic mean of magnitude)
      if (mags.length > 1) {
        // Skip DC bin (index 0) for flatness
        const magsNoDC = mags.subarray(1);
        const gm = geometricMean(magsNoDC);
        let am = 0;
        for (let k = 0; k < magsNoDC.length; k++) am += magsNoDC[k];
        am /= magsNoDC.length;
        totalFlatness += am > 0 ? gm / am : 0;
      }

      windowCount++;
    }

    // Per-band energy and contrast
    for (const band of bandNames) {
      const [lowHz, highHz] = FREQUENCY_BANDS[band];
      const lowBin = Math.max(1, Math.floor(lowHz * fftSize / sampleRate));
      const highBin = Math.min(halfN - 1, Math.ceil(highHz * fftSize / sampleRate));

      let bandSum = 0;
      let bandPeak = -Infinity;
      let bandValley = Infinity;

      for (let k = lowBin; k <= highBin; k++) {
        const mag = mags[k];
        bandSum += mag * mag; // energy = magnitude squared
        if (mag > bandPeak) bandPeak = mag;
        if (mag < bandValley) bandValley = mag;
      }

      bandEnergyAccum[band] += bandSum;
      if (bandPeak > -Infinity) bandPeaks[band].push(bandPeak);
      if (bandValley < Infinity) bandValleys[band].push(bandValley);
    }

    // Total energy for this window
    for (let k = 0; k < mags.length; k++) {
      totalEnergy += mags[k] * mags[k];
    }

    // Spectral flux
    if (prevMags !== null) {
      let flux = 0;
      for (let k = 0; k < mags.length; k++) {
        const diff = mags[k] - prevMags[k];
        if (diff > 0) flux += diff;
      }
      allFluxValues.push(flux);
      allFluxTimes.push((start + hop) / sampleRate);
    }

    prevMags = mags;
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

    const emptyBandEnergy: Record<FrequencyBand, number> = {} as any;
    const emptyContrast: Record<FrequencyBand, number> = {} as any;
    for (const band of bandNames) {
      emptyBandEnergy[band] = SILENCE_DB;
      emptyContrast[band] = 0;
    }

    return {
      centroidHz: centroid,
      rolloffHz: 0,
      flatness: 0,
      bandEnergy: emptyBandEnergy,
      spectralContrast: emptyContrast,
      frequencyResponse: [],
      onsetCount: 0,
      onsetPositions: [],
      spectralFlux: [],
    };
  }

  // Finalize per-band energy (relative to total, in dB)
  const bandEnergy: Record<FrequencyBand, number> = {} as any;
  for (const band of bandNames) {
    bandEnergy[band] = totalEnergy > 0
      ? 10 * Math.log10((bandEnergyAccum[band] || 1e-30) / totalEnergy)
      : SILENCE_DB;
  }

  // Spectral contrast: average peak-to-valley ratio per band (in dB)
  const spectralContrast: Record<FrequencyBand, number> = {} as any;
  for (const band of bandNames) {
    const peaks = bandPeaks[band];
    const valleys = bandValleys[band];
    if (peaks.length > 0 && valleys.length > 0) {
      const avgPeak = peaks.reduce((a, b) => a + b, 0) / peaks.length;
      const avgValley = valleys.reduce((a, b) => a + b, 0) / valleys.length;
      spectralContrast[band] = avgValley > 0
        ? 20 * Math.log10(avgPeak / avgValley)
        : avgPeak > 0 ? 120 : 0;
    } else {
      spectralContrast[band] = 0;
    }
  }

  // Frequency response: average magnitude spectrum, downsampled to ~256 points
  const frequencyResponse: FrequencyResponsePoint[] = [];
  const targetPoints = Math.min(256, halfN);
  const binsPerPoint = Math.max(1, Math.floor(halfN / targetPoints));
  for (let i = 0; i < halfN; i += binsPerPoint) {
    const endBin = Math.min(i + binsPerPoint, halfN);
    let sumMag = 0;
    let count = 0;
    for (let k = i; k < endBin; k++) {
      sumMag += magAccumulator[k] / windowCount;
      count++;
    }
    const avgMag = count > 0 ? sumMag / count : 0;
    const centerBin = i + Math.floor((endBin - i) / 2);
    frequencyResponse.push({
      freqHz: centerBin * sampleRate / fftSize,
      magnitudeDb: avgMag > 0 ? 20 * Math.log10(avgMag) : SILENCE_DB,
    });
  }

  // Onset detection from flux values
  const { onsetCount, onsetPositions } = detectOnsetsFromFlux(
    allFluxValues, allFluxTimes, onsetSensitivity, sampleRate, hop
  );

  // Subsample spectral flux to ~100 points
  const spectralFlux: SpectralFluxPoint[] = [];
  if (allFluxValues.length > 0) {
    const step = Math.max(1, Math.floor(allFluxValues.length / 100));
    for (let i = 0; i < allFluxValues.length; i += step) {
      spectralFlux.push({ timeSec: allFluxTimes[i], flux: allFluxValues[i] });
    }
  }

  return {
    centroidHz: totalCentroid / windowCount,
    rolloffHz: totalRolloff / windowCount,
    flatness: totalFlatness / windowCount,
    bandEnergy,
    spectralContrast,
    frequencyResponse,
    onsetCount,
    onsetPositions,
    spectralFlux,
  };
}

/**
 * Detect onsets from spectral flux values.
 */
function detectOnsetsFromFlux(
  fluxValues: number[],
  fluxTimes: number[],
  sensitivity: number,
  sampleRate: number,
  hop: number,
): { onsetCount: number; onsetPositions: number[] } {
  if (fluxValues.length === 0) return { onsetCount: 0, onsetPositions: [] };

  let sum = 0;
  for (const f of fluxValues) sum += f;
  const mean = sum / fluxValues.length;

  let varSum = 0;
  for (const f of fluxValues) varSum += (f - mean) * (f - mean);
  const stddev = Math.sqrt(varSum / fluxValues.length);

  const threshold = mean + sensitivity * stddev;
  const minSpacingFrames = Math.max(1, Math.floor(sampleRate / (hop * 10)));

  const onsetPositions: number[] = [];
  let lastOnset = -minSpacingFrames;

  for (let i = 0; i < fluxValues.length; i++) {
    if (fluxValues[i] > threshold && (i - lastOnset) >= minSpacingFrames) {
      // Convert flux frame index to sample position
      onsetPositions.push(Math.round(fluxTimes[i] * sampleRate));
      lastOnset = i;
    }
  }

  return { onsetCount: onsetPositions.length, onsetPositions };
}

/**
 * Detect silence regions where audio drops below a threshold.
 */
function detectSilence(
  mono: Float64Array,
  sampleRate: number,
  thresholdDb: number,
  minDurationSec: number
): SilenceRegion[] {
  const windowSize = Math.floor(sampleRate * 0.01);
  if (windowSize === 0 || mono.length < windowSize) return [];

  const thresholdLinear = Math.pow(10, thresholdDb / 20);
  const regions: SilenceRegion[] = [];
  let silenceStart = -1;

  for (let i = 0; i + windowSize <= mono.length; i += windowSize) {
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
        regions.push({ startSec: silenceStart, endSec: timeSec, durationSec: duration });
      }
      silenceStart = -1;
    }
  }

  if (silenceStart >= 0) {
    const endTime = mono.length / sampleRate;
    const duration = endTime - silenceStart;
    if (duration >= minDurationSec) {
      regions.push({ startSec: silenceStart, endSec: endTime, durationSec: duration });
    }
  }

  return regions;
}

/**
 * Compute attack times from onset positions.
 * Attack = time from onset to the next peak amplitude within a short window.
 */
function computeAttackTimes(
  mono: Float64Array,
  sampleRate: number,
  onsetPositions: number[],
): { averageAttackMs: number; attackTimes: number[] } {
  if (onsetPositions.length === 0) return { averageAttackMs: 0, attackTimes: [] };

  const attackTimes: number[] = [];
  // Search for peak within 100ms after each onset
  const searchWindow = Math.floor(sampleRate * 0.1);

  for (const onsetSample of onsetPositions) {
    if (onsetSample >= mono.length) continue;

    let peakSample = onsetSample;
    let peakValue = Math.abs(mono[onsetSample]);

    const end = Math.min(onsetSample + searchWindow, mono.length);
    for (let i = onsetSample; i < end; i++) {
      const abs = Math.abs(mono[i]);
      if (abs > peakValue) {
        peakValue = abs;
        peakSample = i;
      }
    }

    const attackMs = ((peakSample - onsetSample) / sampleRate) * 1000;
    attackTimes.push(attackMs);
  }

  const averageAttackMs = attackTimes.length > 0
    ? attackTimes.reduce((a, b) => a + b, 0) / attackTimes.length
    : 0;

  return { averageAttackMs, attackTimes };
}

/**
 * Compute stereo correlation and width.
 */
function computeStereoMetrics(wav: WavData): { stereoCorrelation: number; stereoWidth: number } {
  if (wav.numChannels < 2) {
    return { stereoCorrelation: 1.0, stereoWidth: 0 };
  }

  const correlation = pearsonCorrelation(wav.channels[0], wav.channels[1]);
  return {
    stereoCorrelation: correlation,
    stereoWidth: 1 - Math.abs(correlation),
  };
}

/**
 * Compute harmonic-to-noise ratio.
 *
 * Process:
 * 1. Find the fundamental period via autocorrelation
 * 2. Estimate harmonic energy by summing at harmonic frequencies
 * 3. HNR = 10 * log10(harmonicEnergy / noiseEnergy)
 */
function computeHNR(mono: Float64Array, sampleRate: number): number {
  if (mono.length < 4096) return 0;

  // Analyze a segment from the middle of the signal (most likely to have stable pitch)
  const segmentLength = Math.min(8192, mono.length);
  const segmentStart = Math.floor((mono.length - segmentLength) / 2);
  const segment = mono.subarray(segmentStart, segmentStart + segmentLength);

  // Detect pitch period
  const period = detectPitchPeriod(segment, sampleRate);
  if (period === 0) return 0; // No clear pitch — can't compute HNR

  // Compute autocorrelation-based HNR
  // HNR = 10 * log10(r(T) / (1 - r(T))) where r(T) is normalized autocorrelation at period T
  let acfAtPeriod = 0;
  let acfAtZero = 0;
  for (let i = 0; i < segment.length - period; i++) {
    acfAtPeriod += segment[i] * segment[i + period];
    acfAtZero += segment[i] * segment[i];
  }

  if (acfAtZero === 0) return 0;

  const r = acfAtPeriod / acfAtZero;
  if (r <= 0 || r >= 1) return r >= 1 ? 60 : 0; // Clamp edge cases

  return 10 * Math.log10(r / (1 - r));
}
