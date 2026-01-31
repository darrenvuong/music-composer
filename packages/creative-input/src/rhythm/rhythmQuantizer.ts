import type { Duration } from 'types';

/**
 * Quantize a beat value to the nearest standard note duration.
 *
 * @param beatsValue - Duration in beats (1 = quarter note at quarter=beat)
 * @param minDuration - Minimum allowed duration (optional)
 * @returns Quantized Duration
 */
export function quantizeDuration(beatsValue: number, minDuration?: Duration): Duration {
  // TODO: Implement in Task 2
  return { numerator: 1, denominator: 4 };
}

/**
 * Convert tap timestamps to rhythm durations.
 *
 * @param tapTimestampsMs - Array of timestamps in milliseconds
 * @param bpm - Beats per minute
 * @param minDuration - Minimum allowed duration (optional)
 * @returns Array of Durations
 */
export function tapsToRhythm(
  tapTimestampsMs: number[],
  bpm: number,
  minDuration?: Duration
): Duration[] {
  // TODO: Implement in Task 2
  return [];
}
