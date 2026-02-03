import type { Duration } from 'types';
import { quantizeDuration } from 'creative-input';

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
