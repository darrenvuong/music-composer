import { msToDuration, durationToMs } from '../utilities/durationUtils';
import type { Duration } from 'types';

describe('durationToMs', () => {
  it('converts quarter note at 120 BPM to 500ms', () => {
    // At 120 BPM: 60000ms / 120 = 500ms per beat
    // Quarter note = 1 beat = 500ms
    const quarter: Duration = { numerator: 1, denominator: 4 };
    expect(durationToMs(quarter, 120)).toBe(500);
  });

  it('converts half note at 120 BPM to 1000ms', () => {
    const half: Duration = { numerator: 1, denominator: 2 };
    expect(durationToMs(half, 120)).toBe(1000);
  });

  it('converts eighth note at 60 BPM to 500ms', () => {
    // At 60 BPM: 1000ms per beat, eighth = 0.5 beats = 500ms
    const eighth: Duration = { numerator: 1, denominator: 8 };
    expect(durationToMs(eighth, 60)).toBe(500);
  });

  it('handles dotted duration (numerator 3)', () => {
    // Dotted quarter = 1.5 beats = 750ms at 120 BPM
    const dottedQuarter: Duration = { numerator: 3, denominator: 8 };
    expect(durationToMs(dottedQuarter, 120)).toBe(750);
  });
});

describe('msToDuration', () => {
  it('converts 500ms at 120 BPM to quarter note', () => {
    const result = msToDuration(500, 120);
    // 500ms / (60000/120) = 1 beat = quarter note
    expect(result.numerator / result.denominator).toBeCloseTo(0.25, 2);
  });

  it('converts 250ms at 120 BPM to eighth note', () => {
    const result = msToDuration(250, 120);
    expect(result.numerator / result.denominator).toBeCloseTo(0.125, 2);
  });

  it('with quantize option snaps to grid', () => {
    // 480ms should snap to 500ms (quarter note) at 120 BPM
    const result = msToDuration(480, 120, { quantize: true });
    expect(result).toEqual({ numerator: 1, denominator: 4 });
  });

  it('without quantize returns raw conversion', () => {
    // 350ms at 120 BPM = 0.7 beats = 2.8 sixteenths, rounds to 3/16
    // This differs from the quantized value (eighth note = 1/8)
    const result = msToDuration(350, 120, { quantize: false });
    // Raw: 3/16 = 0.1875, quantized would snap to 0.125 (eighth)
    expect(result).toEqual({ numerator: 3, denominator: 16 });
  });
});
