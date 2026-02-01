import Fraction from 'fraction.js';
import type { Measure, MeasureElement, TimeSignature, Tuplet } from 'types';
import { durationToFraction } from './duration';

// Type alias for Fraction instance (compatible with NodeNext module resolution)
type FractionInstance = InstanceType<typeof Fraction>;

export interface MeasureValidationResult {
  isValid: boolean;
  isComplete: boolean;
  isOverfilled: boolean;
  expected: { numerator: number; denominator: number };
  actual: { numerator: number; denominator: number };
  difference: { numerator: number; denominator: number };
  message: string;
}

// Get the effective duration of a single element (handles tuplets)
function getElementDuration(element: MeasureElement): FractionInstance {
  if (element.type === 'tuplet') {
    // Tuplet: sum written durations, then apply ratio
    const tuplet = element as Tuplet;
    const writtenSum = tuplet.elements.reduce(
      (sum, el) => sum.add(durationToFraction(el.duration)),
      new Fraction(0)
    );
    // Effective duration = written * (normal / actual)
    // e.g., triplet (3:2) plays 3 notes in space of 2
    return writtenSum.mul(tuplet.ratio.normal).div(tuplet.ratio.actual);
  }

  // Regular note, rest, or chord
  return durationToFraction(element.duration);
}

// Calculate total duration of all elements in a measure
export function getMeasureDuration(measure: Measure): FractionInstance {
  return measure.elements.reduce(
    (total, element) => total.add(getElementDuration(element)),
    new Fraction(0)
  );
}

// Validate a measure against its time signature
export function validateMeasure(
  measure: Measure,
  timeSignature: TimeSignature
): MeasureValidationResult {
  const expected = new Fraction(timeSignature.numerator, timeSignature.denominator);
  const actual = getMeasureDuration(measure);
  const difference = actual.sub(expected);

  const isComplete = difference.equals(0);
  const isOverfilled = difference.compare(0) > 0;
  const isValid = isComplete; // For now, valid = complete (exactly filled)

  let message: string;
  if (isComplete) {
    message = 'Measure is complete';
  } else if (isOverfilled) {
    message = `Measure is overfilled by ${difference.toFraction()}`;
  } else {
    message = `Measure is incomplete by ${difference.abs().toFraction()}`;
  }

  return {
    isValid,
    isComplete,
    isOverfilled,
    expected: { numerator: Number(expected.n), denominator: Number(expected.d) },
    actual: { numerator: Number(actual.n), denominator: Number(actual.d) },
    difference: { numerator: Number(difference.n), denominator: Number(difference.d) },
    message,
  };
}

// Validate all measures in a voice
export function validateVoiceMeasures(
  measures: Measure[],
  timeSignature: TimeSignature
): MeasureValidationResult[] {
  return measures.map((measure) => {
    // Use measure's own time signature if it has one (for mid-piece changes)
    const effectiveTimeSignature = measure.timeSignature || timeSignature;
    return validateMeasure(measure, effectiveTimeSignature);
  });
}
