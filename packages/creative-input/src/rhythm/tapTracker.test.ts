import { describe, it, expect } from 'vitest';
import { TapTracker } from './tapTracker';

describe('TapTracker', () => {
  describe('recordTap / recordTapAt', () => {
    it('records taps with recordTap', () => {
      const tracker = new TapTracker();
      tracker.recordTap();
      tracker.recordTap();
      expect(tracker.count).toBe(2);
    });

    it('records taps at specific timestamps', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);
      tracker.recordTapAt(2000);
      expect(tracker.getTaps()).toEqual([1000, 1500, 2000]);
    });
  });

  describe('getTaps', () => {
    it('returns empty array for new tracker', () => {
      const tracker = new TapTracker();
      expect(tracker.getTaps()).toEqual([]);
    });

    it('returns copy of taps array', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);
      const taps = tracker.getTaps();
      taps.push(2000); // Modify the returned array
      expect(tracker.getTaps()).toEqual([1000, 1500]); // Original unchanged
    });
  });

  describe('getIntervals', () => {
    it('returns empty array for 0 taps', () => {
      const tracker = new TapTracker();
      expect(tracker.getIntervals()).toEqual([]);
    });

    it('returns empty array for 1 tap', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      expect(tracker.getIntervals()).toEqual([]);
    });

    it('returns correct intervals for multiple taps', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500); // 500ms interval
      tracker.recordTapAt(2000); // 500ms interval
      tracker.recordTapAt(2750); // 750ms interval
      expect(tracker.getIntervals()).toEqual([500, 500, 750]);
    });
  });

  describe('estimateBPM', () => {
    it('returns null for 0 taps', () => {
      const tracker = new TapTracker();
      expect(tracker.estimateBPM()).toBeNull();
    });

    it('returns null for 1 tap', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      expect(tracker.estimateBPM()).toBeNull();
    });

    it('calculates 120 BPM for 500ms intervals', () => {
      const tracker = new TapTracker();
      // 500ms between taps = 120 BPM (60000 / 500)
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);
      tracker.recordTapAt(2000);
      expect(tracker.estimateBPM()).toBe(120);
    });

    it('calculates 60 BPM for 1000ms intervals', () => {
      const tracker = new TapTracker();
      // 1000ms between taps = 60 BPM
      tracker.recordTapAt(1000);
      tracker.recordTapAt(2000);
      tracker.recordTapAt(3000);
      expect(tracker.estimateBPM()).toBe(60);
    });

    it('calculates 180 BPM for 333ms intervals', () => {
      const tracker = new TapTracker();
      // 333ms between taps = ~180 BPM
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1333);
      tracker.recordTapAt(1666);
      const bpm = tracker.estimateBPM();
      expect(bpm).toBeCloseTo(180, -1); // Within 10
    });

    it('uses median interval to ignore outliers', () => {
      const tracker = new TapTracker();
      // Most intervals are 500ms (120 BPM), one outlier at 2000ms
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);  // 500ms
      tracker.recordTapAt(2000);  // 500ms
      tracker.recordTapAt(2500);  // 500ms
      tracker.recordTapAt(4500);  // 2000ms outlier
      tracker.recordTapAt(5000);  // 500ms
      const bpm = tracker.estimateBPM();
      // Median of [500, 500, 500, 2000, 500] = 500
      expect(bpm).toBe(120);
    });

    it('clamps BPM to minimum of 20', () => {
      const tracker = new TapTracker();
      // 10000ms interval would be 6 BPM, but should be clamped to 20
      tracker.recordTapAt(0);
      tracker.recordTapAt(10000);
      expect(tracker.estimateBPM()).toBe(20);
    });

    it('clamps BPM to maximum of 300', () => {
      const tracker = new TapTracker();
      // 100ms interval would be 600 BPM, but should be clamped to 300
      tracker.recordTapAt(0);
      tracker.recordTapAt(100);
      tracker.recordTapAt(200);
      expect(tracker.estimateBPM()).toBe(300);
    });

    it('handles even number of intervals for median', () => {
      const tracker = new TapTracker();
      // 4 intervals: [400, 500, 600, 700], median = (500+600)/2 = 550
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1400);  // 400ms
      tracker.recordTapAt(1900);  // 500ms
      tracker.recordTapAt(2500);  // 600ms
      tracker.recordTapAt(3200);  // 700ms
      const bpm = tracker.estimateBPM();
      // 60000 / 550 ≈ 109 BPM
      expect(bpm).toBeCloseTo(109, -1);
    });
  });

  describe('clear', () => {
    it('removes all recorded taps', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);
      tracker.recordTapAt(2000);
      tracker.clear();
      expect(tracker.count).toBe(0);
      expect(tracker.getTaps()).toEqual([]);
    });
  });

  describe('count', () => {
    it('returns 0 for new tracker', () => {
      const tracker = new TapTracker();
      expect(tracker.count).toBe(0);
    });

    it('returns correct count after adding taps', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);
      tracker.recordTapAt(2000);
      expect(tracker.count).toBe(3);
    });

    it('returns 0 after clear', () => {
      const tracker = new TapTracker();
      tracker.recordTapAt(1000);
      tracker.recordTapAt(1500);
      tracker.clear();
      expect(tracker.count).toBe(0);
    });
  });
});
