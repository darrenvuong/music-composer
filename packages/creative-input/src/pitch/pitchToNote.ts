import type { Pitch } from 'types';

/**
 * Convert frequency in Hz to a Pitch.
 * Returns null for invalid or out-of-range frequencies.
 *
 * @param frequencyHz - Frequency in Hz
 * @returns Pitch or null if invalid/out-of-range
 */
export function frequencyToPitch(frequencyHz: number): Pitch | null {
  // TODO: Implement in Task 2
  return null;
}

/**
 * Get cents deviation from nearest note.
 *
 * @param frequencyHz - Frequency in Hz
 * @returns Cents deviation (-50 to +50)
 */
export function getCentsDeviation(frequencyHz: number): number {
  // TODO: Implement in Task 2
  return 0;
}
