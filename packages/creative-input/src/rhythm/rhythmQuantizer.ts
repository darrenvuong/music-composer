import type { Duration } from 'types';

/**
 * Standard duration grid for quantization.
 * Listed from longest to shortest for quantization priority.
 */
export const DURATION_GRID: Array<{ duration: Duration; beatsValue: number }> = [
  // Whole note
  { duration: { numerator: 1, denominator: 1 }, beatsValue: 4.0 },
  // Dotted half
  { duration: { numerator: 3, denominator: 4 }, beatsValue: 3.0 },
  // Half note
  { duration: { numerator: 1, denominator: 2 }, beatsValue: 2.0 },
  // Dotted quarter
  { duration: { numerator: 3, denominator: 8 }, beatsValue: 1.5 },
  // Quarter note
  { duration: { numerator: 1, denominator: 4 }, beatsValue: 1.0 },
  // Dotted eighth
  { duration: { numerator: 3, denominator: 16 }, beatsValue: 0.75 },
  // Eighth note
  { duration: { numerator: 1, denominator: 8 }, beatsValue: 0.5 },
  // Dotted sixteenth
  { duration: { numerator: 3, denominator: 32 }, beatsValue: 0.375 },
  // Sixteenth note
  { duration: { numerator: 1, denominator: 16 }, beatsValue: 0.25 },
  // Thirty-second note
  { duration: { numerator: 1, denominator: 32 }, beatsValue: 0.125 },
];

/**
 * Convert Duration to beats value.
 */
function durationToBeats(duration: Duration): number {
  return (duration.numerator / duration.denominator) * 4;
}

/**
 * Quantize a beat value to the nearest standard note duration.
 *
 * @param beatsValue - Duration in beats (1 = quarter note at quarter=beat)
 * @param minDuration - Minimum allowed duration (optional)
 * @returns Quantized Duration
 */
export function quantizeDuration(beatsValue: number, minDuration?: Duration): Duration {
  // Handle invalid input
  if (!Number.isFinite(beatsValue) || beatsValue <= 0) {
    return { numerator: 1, denominator: 4 }; // Default to quarter note
  }

  // Calculate minimum beats if minDuration provided
  const minBeats = minDuration ? durationToBeats(minDuration) : 0;

  // Find the closest duration in the grid
  let bestMatch = DURATION_GRID[0];
  let bestDistance = Math.abs(beatsValue - bestMatch.beatsValue);

  for (const entry of DURATION_GRID) {
    // Skip if below minimum duration
    if (entry.beatsValue < minBeats) {
      continue;
    }

    const distance = Math.abs(beatsValue - entry.beatsValue);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatch = entry;
    }
  }

  return { ...bestMatch.duration };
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
  // Need at least 2 taps to calculate durations
  if (tapTimestampsMs.length < 2) {
    return [];
  }

  // Validate BPM
  if (!Number.isFinite(bpm) || bpm <= 0) {
    return [];
  }

  // Calculate milliseconds per beat
  const msPerBeat = 60000 / bpm;

  const durations: Duration[] = [];

  // Calculate intervals and convert to durations
  for (let i = 1; i < tapTimestampsMs.length; i++) {
    const intervalMs = tapTimestampsMs[i] - tapTimestampsMs[i - 1];

    // Skip negative or zero intervals
    if (intervalMs <= 0) {
      continue;
    }

    // Convert to beats
    const beatsValue = intervalMs / msPerBeat;

    // Quantize and add
    durations.push(quantizeDuration(beatsValue, minDuration));
  }

  return durations;
}
