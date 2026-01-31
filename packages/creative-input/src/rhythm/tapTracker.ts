/**
 * Tracker for tap rhythm input.
 * Records tap timestamps and calculates intervals/BPM.
 */
export class TapTracker {
  private taps: number[] = [];

  /**
   * Record a tap at the current time.
   */
  recordTap(): void {
    this.taps.push(Date.now());
  }

  /**
   * Record a tap at a specific timestamp.
   * Useful for testing or replaying recorded taps.
   */
  recordTapAt(timestamp: number): void {
    this.taps.push(timestamp);
  }

  /**
   * Get all recorded tap timestamps.
   */
  getTaps(): number[] {
    return [...this.taps];
  }

  /**
   * Get intervals between taps in milliseconds.
   */
  getIntervals(): number[] {
    if (this.taps.length < 2) {
      return [];
    }

    const intervals: number[] = [];
    for (let i = 1; i < this.taps.length; i++) {
      intervals.push(this.taps[i] - this.taps[i - 1]);
    }
    return intervals;
  }

  /**
   * Estimate BPM from recorded tap intervals.
   * Returns null if insufficient taps (need at least 2).
   * Uses median interval to be robust against outliers.
   */
  estimateBPM(): number | null {
    const intervals = this.getIntervals();
    if (intervals.length === 0) {
      return null;
    }

    // Use median interval for robustness
    const sorted = [...intervals].sort((a, b) => a - b);
    const medianIndex = Math.floor(sorted.length / 2);
    const medianInterval =
      sorted.length % 2 === 0
        ? (sorted[medianIndex - 1] + sorted[medianIndex]) / 2
        : sorted[medianIndex];

    // Convert ms interval to BPM (60000 ms/min / interval ms/beat = beats/min)
    if (medianInterval <= 0) {
      return null;
    }

    const bpm = 60000 / medianInterval;

    // Clamp to reasonable range (20-300 BPM)
    return Math.max(20, Math.min(300, bpm));
  }

  /**
   * Clear all recorded taps.
   */
  clear(): void {
    this.taps = [];
  }

  /**
   * Get the number of recorded taps.
   */
  get count(): number {
    return this.taps.length;
  }
}
