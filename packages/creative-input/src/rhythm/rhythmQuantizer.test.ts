import { describe, it, expect } from 'vitest';
import { quantizeDuration, tapsToRhythm, DURATION_GRID } from './rhythmQuantizer';

describe('quantizeDuration', () => {
  it('quantizes 1.0 beats to quarter note {1,4}', () => {
    const duration = quantizeDuration(1.0);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });

  it('quantizes 2.0 beats to half note {1,2}', () => {
    const duration = quantizeDuration(2.0);
    expect(duration).toEqual({ numerator: 1, denominator: 2 });
  });

  it('quantizes 0.5 beats to eighth note {1,8}', () => {
    const duration = quantizeDuration(0.5);
    expect(duration).toEqual({ numerator: 1, denominator: 8 });
  });

  it('quantizes 4.0 beats to whole note {1,1}', () => {
    const duration = quantizeDuration(4.0);
    expect(duration).toEqual({ numerator: 1, denominator: 1 });
  });

  it('quantizes 0.25 beats to sixteenth note {1,16}', () => {
    const duration = quantizeDuration(0.25);
    expect(duration).toEqual({ numerator: 1, denominator: 16 });
  });

  it('quantizes 1.5 beats to dotted quarter {3,8}', () => {
    const duration = quantizeDuration(1.5);
    expect(duration).toEqual({ numerator: 3, denominator: 8 });
  });

  it('quantizes 3.0 beats to dotted half {3,4}', () => {
    const duration = quantizeDuration(3.0);
    expect(duration).toEqual({ numerator: 3, denominator: 4 });
  });

  it('quantizes 1.2 beats to quarter (closest to 1.0)', () => {
    // 1.2 is closer to 1.0 (quarter) than 1.5 (dotted quarter)
    // |1.2 - 1.0| = 0.2, |1.2 - 1.5| = 0.3
    const duration = quantizeDuration(1.2);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });

  it('quantizes 1.6 beats to dotted quarter (closest to 1.5)', () => {
    // 1.6 is closer to 1.5 (dotted quarter) than 1.0 (quarter) or 2.0 (half)
    const duration = quantizeDuration(1.6);
    expect(duration).toEqual({ numerator: 3, denominator: 8 });
  });

  it('returns quarter note for invalid input (0)', () => {
    const duration = quantizeDuration(0);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });

  it('returns quarter note for invalid input (negative)', () => {
    const duration = quantizeDuration(-1);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });

  it('returns quarter note for invalid input (NaN)', () => {
    const duration = quantizeDuration(NaN);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });

  it('respects minDuration parameter', () => {
    // 0.25 beats would normally be 16th note, but with minDuration of eighth...
    const duration = quantizeDuration(0.25, { numerator: 1, denominator: 8 });
    expect(duration).toEqual({ numerator: 1, denominator: 8 });
  });

  it('returns a new object each time (not a reference)', () => {
    const d1 = quantizeDuration(1.0);
    const d2 = quantizeDuration(1.0);
    expect(d1).toEqual(d2);
    expect(d1).not.toBe(d2);
  });
});

describe('tapsToRhythm', () => {
  it('converts evenly spaced taps at 120 BPM to quarter notes', () => {
    // At 120 BPM, one beat = 500ms
    const taps = [0, 500, 1000, 1500];
    const durations = tapsToRhythm(taps, 120);
    expect(durations).toHaveLength(3);
    expect(durations).toEqual([
      { numerator: 1, denominator: 4 },
      { numerator: 1, denominator: 4 },
      { numerator: 1, denominator: 4 },
    ]);
  });

  it('converts taps at 60 BPM (1000ms per beat) to quarter notes', () => {
    const taps = [0, 1000, 2000];
    const durations = tapsToRhythm(taps, 60);
    expect(durations).toHaveLength(2);
    expect(durations).toEqual([
      { numerator: 1, denominator: 4 },
      { numerator: 1, denominator: 4 },
    ]);
  });

  it('converts alternating fast/slow taps to appropriate durations', () => {
    // At 120 BPM, 250ms = eighth note, 500ms = quarter note
    const taps = [0, 250, 750, 1000];
    const durations = tapsToRhythm(taps, 120);
    expect(durations).toHaveLength(3);
    expect(durations[0]).toEqual({ numerator: 1, denominator: 8 }); // 250ms
    expect(durations[1]).toEqual({ numerator: 1, denominator: 4 }); // 500ms
    expect(durations[2]).toEqual({ numerator: 1, denominator: 8 }); // 250ms
  });

  it('returns empty array for single tap', () => {
    const durations = tapsToRhythm([0], 120);
    expect(durations).toEqual([]);
  });

  it('returns empty array for empty taps', () => {
    const durations = tapsToRhythm([], 120);
    expect(durations).toEqual([]);
  });

  it('returns empty array for invalid BPM (0)', () => {
    const durations = tapsToRhythm([0, 500, 1000], 0);
    expect(durations).toEqual([]);
  });

  it('returns empty array for invalid BPM (negative)', () => {
    const durations = tapsToRhythm([0, 500, 1000], -120);
    expect(durations).toEqual([]);
  });

  it('handles very fast taps (16th notes at 120 BPM)', () => {
    // At 120 BPM, 125ms = 16th note
    const taps = [0, 125, 250, 375];
    const durations = tapsToRhythm(taps, 120);
    expect(durations).toHaveLength(3);
    expect(durations).toEqual([
      { numerator: 1, denominator: 16 },
      { numerator: 1, denominator: 16 },
      { numerator: 1, denominator: 16 },
    ]);
  });

  it('respects minDuration parameter', () => {
    // 125ms at 120 BPM is 16th note, but with minDuration eighth...
    const taps = [0, 125, 250];
    const durations = tapsToRhythm(taps, 120, { numerator: 1, denominator: 8 });
    expect(durations).toEqual([
      { numerator: 1, denominator: 8 },
      { numerator: 1, denominator: 8 },
    ]);
  });
});

describe('DURATION_GRID', () => {
  it('contains expected durations', () => {
    const wholeNote = DURATION_GRID.find(
      (d) => d.duration.numerator === 1 && d.duration.denominator === 1
    );
    expect(wholeNote).toBeDefined();
    expect(wholeNote?.beatsValue).toBe(4.0);

    const quarterNote = DURATION_GRID.find(
      (d) => d.duration.numerator === 1 && d.duration.denominator === 4
    );
    expect(quarterNote).toBeDefined();
    expect(quarterNote?.beatsValue).toBe(1.0);
  });
});
