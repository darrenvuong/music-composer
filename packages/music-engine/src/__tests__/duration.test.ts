import {
  addDurations,
  subtractDurations,
  compareDurations,
  durationsEqual,
  dottedDuration,
  durationToFraction,
  fractionToDuration,
  QUARTER_NOTE,
  HALF_NOTE,
  WHOLE_NOTE,
  EIGHTH_NOTE,
  SIXTEENTH_NOTE,
} from '../duration';
import type { Duration } from 'types';

describe('Duration Arithmetic', () => {
  describe('addDurations', () => {
    it('adds two quarter notes to make a half note', () => {
      const result = addDurations(QUARTER_NOTE, QUARTER_NOTE);
      expect(result).toEqual(HALF_NOTE);
    });

    it('adds quarter + eighth = dotted quarter (3/8)', () => {
      const result = addDurations(QUARTER_NOTE, EIGHTH_NOTE);
      expect(result).toEqual({ numerator: 3, denominator: 8 });
    });

    it('adds four quarters to make a whole note', () => {
      let result = QUARTER_NOTE;
      result = addDurations(result, QUARTER_NOTE);
      result = addDurations(result, QUARTER_NOTE);
      result = addDurations(result, QUARTER_NOTE);
      expect(result).toEqual(WHOLE_NOTE);
    });

    it('adds sixteenth notes correctly', () => {
      // 4 sixteenths = 1 quarter
      let result = SIXTEENTH_NOTE;
      result = addDurations(result, SIXTEENTH_NOTE);
      result = addDurations(result, SIXTEENTH_NOTE);
      result = addDurations(result, SIXTEENTH_NOTE);
      expect(result).toEqual(QUARTER_NOTE);
    });
  });

  describe('subtractDurations', () => {
    it('subtracts quarter from half to get quarter', () => {
      const result = subtractDurations(HALF_NOTE, QUARTER_NOTE);
      expect(result).toEqual(QUARTER_NOTE);
    });

    it('subtracts eighth from quarter to get eighth', () => {
      const result = subtractDurations(QUARTER_NOTE, EIGHTH_NOTE);
      expect(result).toEqual(EIGHTH_NOTE);
    });

    it('subtracts to zero', () => {
      const result = subtractDurations(QUARTER_NOTE, QUARTER_NOTE);
      expect(result).toEqual({ numerator: 0, denominator: 1 });
    });
  });

  describe('compareDurations', () => {
    it('returns 1 when first is longer', () => {
      expect(compareDurations(HALF_NOTE, QUARTER_NOTE)).toBe(1);
    });

    it('returns -1 when first is shorter', () => {
      expect(compareDurations(EIGHTH_NOTE, QUARTER_NOTE)).toBe(-1);
    });

    it('returns 0 when equal', () => {
      expect(compareDurations(QUARTER_NOTE, QUARTER_NOTE)).toBe(0);
    });

    it('handles equivalent fractions (2/8 = 1/4)', () => {
      const twoEighths: Duration = { numerator: 2, denominator: 8 };
      expect(compareDurations(twoEighths, QUARTER_NOTE)).toBe(0);
    });

    it('handles complex equivalent fractions', () => {
      const fourSixteenths: Duration = { numerator: 4, denominator: 16 };
      expect(compareDurations(fourSixteenths, QUARTER_NOTE)).toBe(0);
    });
  });

  describe('durationsEqual', () => {
    it('returns true for equal durations', () => {
      expect(durationsEqual(QUARTER_NOTE, QUARTER_NOTE)).toBe(true);
    });

    it('returns true for equivalent fractions', () => {
      const twoEighths: Duration = { numerator: 2, denominator: 8 };
      expect(durationsEqual(twoEighths, QUARTER_NOTE)).toBe(true);
    });

    it('returns false for different durations', () => {
      expect(durationsEqual(QUARTER_NOTE, HALF_NOTE)).toBe(false);
    });

    it('returns true for reduced vs non-reduced fractions', () => {
      const eightThirtySeconds: Duration = { numerator: 8, denominator: 32 };
      expect(durationsEqual(eightThirtySeconds, QUARTER_NOTE)).toBe(true);
    });
  });

  describe('dottedDuration', () => {
    it('creates dotted quarter (3/8) from quarter', () => {
      const result = dottedDuration(QUARTER_NOTE);
      expect(result).toEqual({ numerator: 3, denominator: 8 });
    });

    it('creates dotted half (3/4) from half', () => {
      const result = dottedDuration(HALF_NOTE);
      expect(result).toEqual({ numerator: 3, denominator: 4 });
    });

    it('creates dotted eighth (3/16) from eighth', () => {
      const result = dottedDuration(EIGHTH_NOTE);
      expect(result).toEqual({ numerator: 3, denominator: 16 });
    });

    it('creates dotted whole (3/2) from whole', () => {
      const result = dottedDuration(WHOLE_NOTE);
      expect(result).toEqual({ numerator: 3, denominator: 2 });
    });
  });

  describe('fraction conversion', () => {
    it('round-trips duration through fraction', () => {
      const original: Duration = { numerator: 3, denominator: 16 };
      const fraction = durationToFraction(original);
      const result = fractionToDuration(fraction);
      expect(durationsEqual(result, original)).toBe(true);
    });

    it('round-trips quarter note', () => {
      const fraction = durationToFraction(QUARTER_NOTE);
      const result = fractionToDuration(fraction);
      expect(result).toEqual(QUARTER_NOTE);
    });

    it('simplifies fractions on round-trip', () => {
      const nonReduced: Duration = { numerator: 4, denominator: 16 };
      const fraction = durationToFraction(nonReduced);
      const result = fractionToDuration(fraction);
      // Fraction.js reduces fractions, so 4/16 becomes 1/4
      expect(result).toEqual(QUARTER_NOTE);
    });
  });

  describe('complex arithmetic', () => {
    it('calculates measure duration: half + quarter + two eighths = whole', () => {
      let result = HALF_NOTE;
      result = addDurations(result, QUARTER_NOTE);
      result = addDurations(result, EIGHTH_NOTE);
      result = addDurations(result, EIGHTH_NOTE);
      expect(result).toEqual(WHOLE_NOTE);
    });

    it('calculates triplet space: 3 eighth notes worth = 3/8', () => {
      let result = EIGHTH_NOTE;
      result = addDurations(result, EIGHTH_NOTE);
      result = addDurations(result, EIGHTH_NOTE);
      expect(result).toEqual({ numerator: 3, denominator: 8 });
    });
  });
});
