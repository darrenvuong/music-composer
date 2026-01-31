import type { AudioQualityResult, AudioQualityRating } from '../types';

/**
 * SNR thresholds for quality ratings (in dB).
 */
export const SNR_THRESHOLDS = {
  excellent: 18,
  good: 15,
  acceptable: 10,
  poor: 5,
} as const;

/**
 * Quality rating messages.
 */
const QUALITY_MESSAGES: Record<AudioQualityRating, string> = {
  excellent: 'Excellent audio quality - ideal for pitch detection',
  good: 'Good audio quality - reliable pitch detection',
  acceptable: 'Acceptable audio quality - pitch detection may work with some errors',
  poor: 'Poor audio quality - pitch detection may be unreliable',
  'very-poor': 'Very poor audio quality - pitch detection not recommended',
};

/**
 * Convert linear RMS (0-1) to decibels.
 * Uses -Infinity as floor for zero values.
 */
function rmsToDb(rms: number): number {
  if (rms <= 0) {
    return -Infinity;
  }
  return 20 * Math.log10(rms);
}

/**
 * Determine quality rating from SNR in dB.
 */
function snrToRating(snrDb: number): AudioQualityRating {
  if (snrDb >= SNR_THRESHOLDS.excellent) {
    return 'excellent';
  }
  if (snrDb >= SNR_THRESHOLDS.good) {
    return 'good';
  }
  if (snrDb >= SNR_THRESHOLDS.acceptable) {
    return 'acceptable';
  }
  if (snrDb >= SNR_THRESHOLDS.poor) {
    return 'poor';
  }
  return 'very-poor';
}

/**
 * Estimate audio quality based on signal and noise levels.
 *
 * @param signalRms - RMS level of signal (0-1)
 * @param noiseFloorRms - RMS level of noise floor (0-1)
 * @returns Audio quality assessment
 */
export function estimateAudioQuality(
  signalRms: number,
  noiseFloorRms: number
): AudioQualityResult {
  // Handle edge cases
  if (!Number.isFinite(signalRms) || signalRms < 0) {
    signalRms = 0;
  }
  if (!Number.isFinite(noiseFloorRms) || noiseFloorRms < 0) {
    noiseFloorRms = 0;
  }

  // Calculate RMS in dB
  const rmsDb = rmsToDb(signalRms);

  // Calculate SNR in dB
  // SNR = 20 * log10(signal / noise) = rmsDb(signal) - rmsDb(noise)
  let snrDb: number;
  if (noiseFloorRms <= 0) {
    // No noise detected - excellent SNR (cap at reasonable max)
    snrDb = signalRms > 0 ? 60 : 0;
  } else if (signalRms <= 0) {
    // No signal - terrible SNR
    snrDb = -60;
  } else {
    snrDb = rmsToDb(signalRms) - rmsToDb(noiseFloorRms);
  }

  // Determine rating
  const rating = snrToRating(snrDb);

  return {
    snrDb,
    rmsDb: Number.isFinite(rmsDb) ? rmsDb : -100,
    rating,
    message: QUALITY_MESSAGES[rating],
  };
}

/**
 * Check if audio quality is sufficient for pitch detection.
 * Acceptable, good, and excellent ratings are considered sufficient.
 *
 * @param quality - Audio quality result
 * @returns True if quality is acceptable or better
 */
export function isQualitySufficient(quality: AudioQualityResult): boolean {
  return (
    quality.rating === 'excellent' ||
    quality.rating === 'good' ||
    quality.rating === 'acceptable'
  );
}
