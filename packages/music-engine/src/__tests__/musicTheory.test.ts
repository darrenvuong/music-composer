/**
 * Tests for musicTheory utilities (getTotalDuration, isMeasureFull, applyDot,
 * durationToSeconds). Moved here from apps/web — these test pure music-engine
 * functions and don't need a React/Vitest host.
 */
import { getTotalDuration, isMeasureFull, durationToSeconds, applyDot } from '..';
import type { MeasureElement, Note, Rest, Tuplet, NoteElement } from 'types';

function createNote(numerator: number, denominator: number): Note {
  return {
    type: 'note',
    id: `note-${Math.random()}`,
    pitch: { step: 'C', octave: 4 },
    duration: { numerator, denominator },
  };
}

function createRest(numerator: number, denominator: number): Rest {
  return {
    type: 'rest',
    id: `rest-${Math.random()}`,
    duration: { numerator, denominator },
  };
}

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
    const elements: MeasureElement[] = [createNote(1, 4), createNote(1, 4)];
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('calculates duration for mixed note values', () => {
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createNote(1, 8),
      createNote(1, 8),
    ];
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('calculates duration for rests', () => {
    const elements: MeasureElement[] = [createNote(1, 4), createRest(1, 4)];
    expect(getTotalDuration(elements)).toBeCloseTo(0.5);
  });

  it('calculates duration for triplets correctly', () => {
    // Triplet: 3 eighth notes in time of 2 -> 3/8 × 2/3 = 1/4
    const tripletElements: NoteElement[] = [
      createNote(1, 8),
      createNote(1, 8),
      createNote(1, 8),
    ];
    const elements: MeasureElement[] = [createTuplet(tripletElements, 3, 2)];
    expect(getTotalDuration(elements)).toBeCloseTo(0.25);
  });

  it('calculates duration for quintuplets correctly', () => {
    // Quintuplet: 5 sixteenths in time of 4 -> 5/16 × 4/5 = 1/4
    const quintupletElements: NoteElement[] = [
      createNote(1, 16),
      createNote(1, 16),
      createNote(1, 16),
      createNote(1, 16),
      createNote(1, 16),
    ];
    const elements: MeasureElement[] = [createTuplet(quintupletElements, 5, 4)];
    expect(getTotalDuration(elements)).toBeCloseTo(0.25);
  });

  it('calculates mixed elements with tuplet', () => {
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
    const elements: MeasureElement[] = [createNote(1, 4), createNote(1, 4)];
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
    const tripletElements: NoteElement[] = [
      createNote(1, 8),
      createNote(1, 8),
      createNote(1, 8),
    ];
    const elements: MeasureElement[] = [
      createNote(1, 4),
      createTuplet(tripletElements, 3, 2),
      createNote(1, 4),
      createNote(1, 4),
    ];
    expect(isMeasureFull(elements, timeSignature44)).toBe(true);
  });

  it('detects overflow with tuplets', () => {
    // Regression: tuplets used to be ignored so this overfilled measure
    // (4 quarters + triplet = 1.25 of a whole) was reported as not full.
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
      createTuplet(tripletElements, 3, 2),
    ];
    expect(getTotalDuration(elements)).toBeGreaterThan(1);
    expect(isMeasureFull(elements, timeSignature44)).toBe(true);
  });
});

describe('durationToSeconds', () => {
  it('calculates quarter note at 120 BPM', () => {
    expect(durationToSeconds({ numerator: 1, denominator: 4 }, 120)).toBeCloseTo(0.5);
  });

  it('calculates whole note at 120 BPM', () => {
    expect(durationToSeconds({ numerator: 1, denominator: 1 }, 120)).toBeCloseTo(2);
  });

  it('calculates eighth note at 120 BPM', () => {
    expect(durationToSeconds({ numerator: 1, denominator: 8 }, 120)).toBeCloseTo(0.25);
  });

  it('calculates dotted quarter at 120 BPM', () => {
    expect(durationToSeconds({ numerator: 3, denominator: 8 }, 120)).toBeCloseTo(0.75);
  });
});

describe('applyDot', () => {
  it('applies dot to quarter note', () => {
    const result = applyDot({ numerator: 1, denominator: 4 });
    expect(result).toEqual({ numerator: 3, denominator: 8 });
  });

  it('applies dot to half note', () => {
    const result = applyDot({ numerator: 1, denominator: 2 });
    expect(result).toEqual({ numerator: 3, denominator: 4 });
  });

  it('applies dot to eighth note', () => {
    const result = applyDot({ numerator: 1, denominator: 8 });
    expect(result).toEqual({ numerator: 3, denominator: 16 });
  });
});
