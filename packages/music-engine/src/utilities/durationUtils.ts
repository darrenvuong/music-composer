import type { Duration } from 'types';

/**
 * Standard duration grid for quantization.
 * Listed from longest to shortest for quantization priority.
 */
const DURATION_GRID: Array<{ duration: Duration; beatsValue: number }> = [
  { duration: { numerator: 1, denominator: 1 }, beatsValue: 4.0 },
  { duration: { numerator: 3, denominator: 4 }, beatsValue: 3.0 },
  { duration: { numerator: 1, denominator: 2 }, beatsValue: 2.0 },
  { duration: { numerator: 3, denominator: 8 }, beatsValue: 1.5 },
  { duration: { numerator: 1, denominator: 4 }, beatsValue: 1.0 },
  { duration: { numerator: 3, denominator: 16 }, beatsValue: 0.75 },
  { duration: { numerator: 1, denominator: 8 }, beatsValue: 0.5 },
  { duration: { numerator: 3, denominator: 32 }, beatsValue: 0.375 },
  { duration: { numerator: 1, denominator: 16 }, beatsValue: 0.25 },
  { duration: { numerator: 1, denominator: 32 }, beatsValue: 0.125 },
];

/**
 * Convert Duration to beats value.
 */
function durationToBeatsValue(duration: Duration): number {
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
  if (!Number.isFinite(beatsValue) || beatsValue <= 0) {
    return { numerator: 1, denominator: 4 };
  }

  const minBeats = minDuration ? durationToBeatsValue(minDuration) : 0;

  let bestMatch = DURATION_GRID[0];
  let bestDistance = Math.abs(beatsValue - bestMatch.beatsValue);

  for (const entry of DURATION_GRID) {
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
 * Convert a Duration to milliseconds at a given tempo.
 *
 * @param duration - The duration to convert
 * @param bpm - Tempo in beats per minute
 * @returns Duration in milliseconds
 */
export function durationToMs(duration: Duration, bpm: number): number {
  // Duration fraction represents fraction of whole note
  // Quarter note = 1/4, so beats = (1/4) * 4 = 1 beat
  const beats = (duration.numerator / duration.denominator) * 4;
  const msPerBeat = 60000 / bpm;
  return beats * msPerBeat;
}

/**
 * Convert milliseconds to a Duration at a given tempo.
 *
 * @param ms - Duration in milliseconds
 * @param bpm - Tempo in beats per minute
 * @param options - Quantization options
 * @returns Duration object
 */
export function msToDuration(
  ms: number,
  bpm: number,
  options: { quantize?: boolean } = {}
): Duration {
  const msPerBeat = 60000 / bpm;
  const beats = ms / msPerBeat;

  if (options.quantize) {
    return quantizeDuration(beats);
  }

  // Convert beats to duration fraction
  // 1 beat = quarter note = { numerator: 1, denominator: 4 }
  // Use denominator 16 for reasonable precision
  const sixteenths = Math.round(beats * 4);
  return {
    numerator: sixteenths,
    denominator: 16,
  };
}
