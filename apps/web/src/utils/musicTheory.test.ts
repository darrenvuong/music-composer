import { describe, it, expect } from 'vitest';
import { getTotalDuration, isMeasureFull, durationToSeconds, applyDot } from './musicTheory';
import type { MeasureElement, Note, Rest, Tuplet, NoteElement } from 'types';

// Helper to create a note element
function createNote(numerator: number, denominator: number): Note {
  return {
    type: 'note',
    id: `note-${Math.random()}`,
    pitch: { step: 'C', octave: 4 },
    duration: { numerator, denominator },
  };
}

// Helper to create a rest element
function createRest(numerator: number, denominator: number): Rest {
  return {
    type: 'rest',
    id: `rest-${Math.random()}`,
    duration: { numerator, denominator },
  };
}

// Helper to create a tuplet
function createTuplet(
  elements: NoteElement[],
  actual: number,
  normal: number
): Tuplet {
  return {
    type: 'tuplet',
    id: `tuplet-${Math.random()}`,
    ratio: { actual, normal },
    elements,
  };
}

describe('getTotalDuration', () => {
  it('calculates duration for simple notes', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4), // quarter
      createNote(1, 4), // quarter
    ];
    // 1/4 + 1/4 = 2/4 = 0.5 (half of whole note)
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('calculates duration for mixed note values', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4),  // quarter = 0.25
      createNote(1, 8),  // eighth = 0.125
      createNote(1, 8),  // eighth = 0.125
    ];
    // 0.25 + 0.125 + 0.125 = 0.5
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('calculates duration for rests', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createRest(1, 4),
    ];
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('calculates duration for triplets correctly', () => {
    // Triplet: 3 eighth notes in time of 2
    // Written: 3 × 1/8 = 3/8
    // Actual: 3/8 × (2/3) = 2/8 = 1/4
    const tripletElements: NoteElement[] = [
      createNote(1, 8),
      createNote(1, 8),
      createNote(1, 8),
    ];
    const elements: MeasureElement[] = [
      createTuplet(tripletElements, 3, 2),
    ];
    expect(getTotalDuration(elements)).toBeCloseTo(0.25); // 1/4 of whole note
  });

  it('calculates duration for quintuplets correctly', () => {
    // Quintuplet: 5 sixteenth notes in time of 4
    // Written: 5 × 1/16 = 5/16
    // Actual: 5/16 × (4/5) = 4/16 = 1/4
    const quintupletElements: NoteElement[] = [
      createNote(1, 16),
      createNote(1, 16),
      createNote(1, 16),
      createNote(1, 16),
      createNote(1, 16),
    ];
    const elements: MeasureElement[] = [
      createTuplet(quintupletElements, 5, 4),
    ];
    expect(getTotalDuration(elements)).toBeCloseTo(0.25);
  });

  it('calculates mixed elements with tuplet', () => {
    // Quarter note + triplet of eighths
    // 1/4 + 1/4 = 1/2
    const tripletElements: NoteElement[] = [
      createNote(1, 8),
      createNote(1, 8),
      createNote(1, 8),
    ];
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createTuplet(tripletElements, 3, 2),
    ];
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('returns 0 for empty elements', () => {
    expect(getTotalDuration([])).toBe(0);
  });
});

describe('isMeasureFull', () => {
  const timeSignature44 = { numerator: 4, denominator: 4 };
  const timeSignature34 = { numerator: 3, denominator: 4 };

  it('returns false for empty measure', () => {
    expect(isMeasureFull([], timeSignature44)).toBe(false);
  });

  it('returns true for full 4/4 measure', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createNote(1, 4),
      createNote(1, 4),
      createNote(1, 4),
    ];
    expect(isMeasureFull(elements, timeSignature44)).toBe(true);
  });

  it('returns false for partial 4/4 measure', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createNote(1, 4),
    ];
    expect(isMeasureFull(elements, timeSignature44)).toBe(false);
  });

  it('returns true for full 3/4 measure', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createNote(1, 4),
      createNote(1, 4),
    ];
    expect(isMeasureFull(elements, timeSignature34)).toBe(true);
  });

  it('correctly handles measure with tuplet', () => {
    // 4/4 measure with quarter + triplet + quarter + quarter = full
    const tripletElements: NoteElement[] = [
      createNote(1, 8),
      createNote(1, 8),
      createNote(1, 8),
    ];
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createTuplet(tripletElements, 3, 2), // = 1/4
      createNote(1, 4),
      createNote(1, 4),
    ];
    expect(isMeasureFull(elements, timeSignature44)).toBe(true);
  });

  it('detects overflow with tuplets', () => {
    // This was the bug: tuplets were ignored, so this would pass as "not full"
    // 4/4 measure with 4 quarters + triplet = overflow
    const tripletElements: NoteElement[] = [
      createNote(1, 8),
      createNote(1, 8),
      createNote(1, 8),
    ];
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createNote(1, 4),
      createNote(1, 4),
      createNote(1, 4),
      createTuplet(tripletElements, 3, 2), // This pushes it over
    ];
    // Total = 1 + 0.25 = 1.25, which is > 1 (full measure)
    expect(getTotalDuration(elements)).toBeGreaterThan(1);
    expect(isMeasureFull(elements, timeSignature44)).toBe(true);
  });
});

describe('durationToSeconds', () => {
  it('calculates quarter note at 120 BPM', () => {
    // 120 BPM = 0.5 seconds per beat
    expect(durationToSeconds({ numerator: 1, denominator: 4 }, 120)).toBeCloseTo(0.5);
  });

  it('calculates whole note at 120 BPM', () => {
    // Whole note = 4 beats = 2 seconds at 120 BPM
    expect(durationToSeconds({ numerator: 1, denominator: 1 }, 120)).toBeCloseTo(2);
  });

  it('calculates eighth note at 120 BPM', () => {
    // Eighth note = 0.5 beats = 0.25 seconds at 120 BPM
    expect(durationToSeconds({ numerator: 1, denominator: 8 }, 120)).toBeCloseTo(0.25);
  });

  it('calculates dotted quarter at 120 BPM', () => {
    // Dotted quarter = 1.5 beats = 0.75 seconds at 120 BPM
    expect(durationToSeconds({ numerator: 3, denominator: 8 }, 120)).toBeCloseTo(0.75);
  });
});

describe('applyDot', () => {
  it('applies dot to quarter note', () => {
    const result = applyDot({ numerator: 1, denominator: 4 });
    // 1/4 dotted = 3/8
    expect(result.numerator).toBe(3);
    expect(result.denominator).toBe(8);
  });

  it('applies dot to half note', () => {
    const result = applyDot({ numerator: 1, denominator: 2 });
    // 1/2 dotted = 3/4
    expect(result.numerator).toBe(3);
    expect(result.denominator).toBe(4);
  });

  it('applies dot to eighth note', () => {
    const result = applyDot({ numerator: 1, denominator: 8 });
    // 1/8 dotted = 3/16
    expect(result.numerator).toBe(3);
    expect(result.denominator).toBe(16);
  });
});
