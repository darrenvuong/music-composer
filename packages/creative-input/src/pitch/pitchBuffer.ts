/**
 * Convert frequency to semitone value (MIDI-like).
 */
function frequencyToSemitone(frequency: number): number {
  return 12 * Math.log2(frequency / 440) + 69;
}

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
   * Maintains buffer at maxSize, dropping oldest readings.
   */
  add(frequency: number, clarity: number): void {
    this.buffer.push({ frequency, clarity });

    // Keep buffer at max size
    if (this.buffer.length > this.maxSize) {
      this.buffer.shift();
    }
  }

  /**
   * Get stable pitch frequency if consistent readings exist.
   * Looks at the most recent readings and checks if they're within threshold.
   *
   * @param requiredCount - Number of consistent readings required
   * @param semitoneThreshold - Maximum semitone variance allowed
   * @returns Average frequency if stable, null otherwise
   */
  getStablePitch(requiredCount: number = 3, semitoneThreshold: number = 0.5): number | null {
    if (this.buffer.length < requiredCount) {
      return null;
    }

    // Get the most recent readings
    const recent = this.buffer.slice(-requiredCount);

    // Calculate semitone values
    const semitones = recent.map((r) => frequencyToSemitone(r.frequency));

    // Find min and max semitone
    const minSemitone = Math.min(...semitones);
    const maxSemitone = Math.max(...semitones);

    // Check if variance is within threshold
    if (maxSemitone - minSemitone > semitoneThreshold) {
      return null;
    }

    // Calculate weighted average frequency (weighted by clarity)
    const totalWeight = recent.reduce((sum, r) => sum + r.clarity, 0);
    if (totalWeight === 0) {
      // Fall back to simple average if no clarity values
      return recent.reduce((sum, r) => sum + r.frequency, 0) / recent.length;
    }

    const weightedSum = recent.reduce((sum, r) => sum + r.frequency * r.clarity, 0);
    return weightedSum / totalWeight;
  }

  /**
   * Clear all buffered readings.
   */
  clear(): void {
    this.buffer = [];
  }

  /**
   * Get current buffer size.
   */
  get size(): number {
    return this.buffer.length;
  }
}
