import Fraction from 'fraction.js';
import type { Duration } from 'types';

// Type alias for Fraction instance (compatible with NodeNext module resolution)
type FractionInstance = InstanceType<typeof Fraction>;

// Convert Duration object to Fraction.js instance
export function durationToFraction(duration: Duration): FractionInstance {
  return new Fraction(duration.numerator, duration.denominator);
}

// Convert Fraction.js instance to Duration object (for JSON serialization)
// Fraction.js v5+ returns bigint, so we convert to number
export function fractionToDuration(fraction: FractionInstance): Duration {
  return { numerator: Number(fraction.n), denominator: Number(fraction.d) };
}

// Add two durations, return new Duration
export function addDurations(a: Duration, b: Duration): Duration {
  const result = durationToFraction(a).add(durationToFraction(b));
  return fractionToDuration(result);
}

// Subtract b from a, return new Duration
export function subtractDurations(a: Duration, b: Duration): Duration {
  const result = durationToFraction(a).sub(durationToFraction(b));
  return fractionToDuration(result);
}

// Compare durations: returns -1 if a < b, 0 if equal, 1 if a > b
export function compareDurations(a: Duration, b: Duration): -1 | 0 | 1 {
  const comparison = durationToFraction(a).compare(durationToFraction(b));
  return comparison as -1 | 0 | 1;
}

// Check if two durations are equal
export function durationsEqual(a: Duration, b: Duration): boolean {
  return durationToFraction(a).equals(durationToFraction(b));
}

// Common duration constants
export const WHOLE_NOTE: Duration = { numerator: 1, denominator: 1 };
export const HALF_NOTE: Duration = { numerator: 1, denominator: 2 };
export const QUARTER_NOTE: Duration = { numerator: 1, denominator: 4 };
export const EIGHTH_NOTE: Duration = { numerator: 1, denominator: 8 };
export const SIXTEENTH_NOTE: Duration = { numerator: 1, denominator: 16 };

// Create dotted duration (multiply by 1.5)
export function dottedDuration(duration: Duration): Duration {
  const fraction = durationToFraction(duration);
  const dotted = fraction.mul(new Fraction(3, 2));
  return fractionToDuration(dotted);
}

/**
 * Convert duration to beats (quarter note = 1 beat).
 * A whole note = 4 beats, half note = 2 beats, etc.
 */
export function durationToBeats(duration: Duration): number {
  return (duration.numerator / duration.denominator) * 4;
}

/**
 * Convert duration to seconds at given tempo.
 * @param duration - The duration to convert
 * @param tempo - Tempo in BPM (beats per minute)
 */
export function durationToSeconds(duration: Duration, tempo: number): number {
  const beats = durationToBeats(duration);
  return beats / (tempo / 60);
}

/**
 * Convert beats to seconds at given tempo.
 * @param beats - Number of beats
 * @param tempo - Tempo in BPM (beats per minute)
 */
export function beatsToSeconds(beats: number, tempo: number): number {
  return beats / (tempo / 60);
}
