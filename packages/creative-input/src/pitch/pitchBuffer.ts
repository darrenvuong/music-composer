/**
 * Buffer for smoothing pitch detection results.
 * Requires multiple consistent readings before reporting stable pitch.
 */
export class PitchBuffer {
  private buffer: { frequency: number; clarity: number }[] = [];
  private maxSize: number;

  constructor(maxSize: number = 10) {
    this.maxSize = maxSize;
  }

  /**
   * Add a pitch detection reading to the buffer.
   */
  add(frequency: number, clarity: number): void {
    // TODO: Implement in Task 2
  }

  /**
   * Get stable pitch frequency if consistent readings exist.
   *
   * @param requiredCount - Number of consistent readings required
   * @param semitoneThreshold - Maximum semitone variance allowed
   * @returns Average frequency if stable, null otherwise
   */
  getStablePitch(requiredCount: number = 3, semitoneThreshold: number = 0.5): number | null {
    // TODO: Implement in Task 2
    return null;
  }

  /**
   * Clear all buffered readings.
   */
  clear(): void {
    this.buffer = [];
  }
}
