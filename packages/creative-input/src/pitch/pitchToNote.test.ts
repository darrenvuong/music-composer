import { describe, it, expect } from 'vitest';
import { frequencyToPitch, getCentsDeviation } from './pitchToNote';

describe('frequencyToPitch', () => {
  it('converts 440 Hz to A4', () => {
    const pitch = frequencyToPitch(440);
    expect(pitch).toEqual({ step: 'A', octave: 4, alter: 0 });
  });

  it('converts 261.63 Hz to C4 (middle C)', () => {
    const pitch = frequencyToPitch(261.63);
    expect(pitch).toEqual({ step: 'C', octave: 4, alter: 0 });
  });

  it('converts 329.63 Hz to E4', () => {
    const pitch = frequencyToPitch(329.63);
    expect(pitch).toEqual({ step: 'E', octave: 4, alter: 0 });
  });

  it('converts 466.16 Hz to A#4/Bb4', () => {
    const pitch = frequencyToPitch(466.16);
    expect(pitch).toEqual({ step: 'A', octave: 4, alter: 1 });
  });

  it('converts 880 Hz to A5', () => {
    const pitch = frequencyToPitch(880);
    expect(pitch).toEqual({ step: 'A', octave: 5, alter: 0 });
  });

  it('converts 220 Hz to A3', () => {
    const pitch = frequencyToPitch(220);
    expect(pitch).toEqual({ step: 'A', octave: 3, alter: 0 });
  });

  it('returns null for 0 Hz', () => {
    expect(frequencyToPitch(0)).toBeNull();
  });

  it('returns null for negative frequency', () => {
    expect(frequencyToPitch(-440)).toBeNull();
  });

  it('returns null for NaN', () => {
    expect(frequencyToPitch(NaN)).toBeNull();
  });

  it('returns null for Infinity', () => {
    expect(frequencyToPitch(Infinity)).toBeNull();
  });

  it('returns null for frequency below vocal range (C2 = 65.41 Hz)', () => {
    // Below C2 (65.41 Hz)
    expect(frequencyToPitch(50)).toBeNull();
  });

  it('returns null for frequency above vocal range (C6 = 1046.5 Hz)', () => {
    // Above C6 (1046.5 Hz)
    expect(frequencyToPitch(1200)).toBeNull();
  });

  it('accepts frequency at lower bound of vocal range (C2)', () => {
    const pitch = frequencyToPitch(65.41);
    expect(pitch).toEqual({ step: 'C', octave: 2, alter: 0 });
  });

  it('accepts frequency at upper bound of vocal range (C6)', () => {
    const pitch = frequencyToPitch(1046.5);
    expect(pitch).toEqual({ step: 'C', octave: 6, alter: 0 });
  });
});

describe('getCentsDeviation', () => {
  it('returns 0 cents for exact A4 (440 Hz)', () => {
    const cents = getCentsDeviation(440);
    expect(Math.abs(cents)).toBeLessThan(1);
  });

  it('returns positive cents for slightly sharp note', () => {
    // 442 Hz is sharp of A4
    const cents = getCentsDeviation(442);
    expect(cents).toBeGreaterThan(0);
    expect(cents).toBeLessThan(50);
  });

  it('returns negative cents for slightly flat note', () => {
    // 438 Hz is flat of A4
    const cents = getCentsDeviation(438);
    expect(cents).toBeLessThan(0);
    expect(cents).toBeGreaterThan(-50);
  });

  it('returns approximately 8 cents for 442 Hz', () => {
    // 442 Hz is about 7.85 cents sharp of 440 Hz
    const cents = getCentsDeviation(442);
    expect(cents).toBeCloseTo(7.85, 0);
  });

  it('returns 0 for invalid input (0 Hz)', () => {
    expect(getCentsDeviation(0)).toBe(0);
  });

  it('returns 0 for invalid input (negative)', () => {
    expect(getCentsDeviation(-440)).toBe(0);
  });

  it('returns 0 for invalid input (NaN)', () => {
    expect(getCentsDeviation(NaN)).toBe(0);
  });
});
