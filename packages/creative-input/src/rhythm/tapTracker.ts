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
    // TODO: Implement in Task 2
  }

  /**
   * Get intervals between taps in milliseconds.
   */
  getIntervals(): number[] {
    // TODO: Implement in Task 2
    return [];
  }

  /**
   * Estimate BPM from recorded tap intervals.
   * Returns null if insufficient taps.
   */
  estimateBPM(): number | null {
    // TODO: Implement in Task 2
    return null;
  }

  /**
   * Clear all recorded taps.
   */
  clear(): void {
    this.taps = [];
  }
}
