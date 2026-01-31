import type { Pitch, Duration } from 'types';

/**
 * Result of pitch detection from audio signal.
 */
export interface PitchDetectionResult {
  /** Detected pitch, or null if no valid pitch detected */
  pitch: Pitch | null;
  /** Raw frequency in Hz */
  frequency: number;
  /** Clarity/confidence of detection (0-1) */
  clarity: number;
  /** Cents deviation from nearest note (-50 to +50) */
  centsDeviation: number;
}

/**
 * Audio quality rating levels.
 */
export type AudioQualityRating = 'excellent' | 'good' | 'acceptable' | 'poor' | 'very-poor';

/**
 * Result of audio quality assessment.
 */
export interface AudioQualityResult {
  /** Signal-to-noise ratio in decibels */
  snrDb: number;
  /** RMS level of signal in decibels */
  rmsDb: number;
  /** Quality rating based on SNR */
  rating: AudioQualityRating;
  /** Human-readable message about quality */
  message: string;
}

/**
 * A single tap event for rhythm input.
 */
export interface TapEvent {
  /** Timestamp in milliseconds */
  timestamp: number;
}
