import type { Pitch, Duration, MeasureElement, Tuplet } from 'types';

/**
 * Chord type definitions.
 */
export type ChordType = 'none' | 'major' | 'minor' | 'dom7';

/**
 * Semitone intervals for each chord type.
 */
const CHORD_INTERVALS: Record<Exclude<ChordType, 'none'>, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  dom7: [0, 4, 7, 10],
};

const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

const STEP_TO_SEMITONE: Record<string, number> = {
  'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11,
};

/**
 * Get all pitches in a chord given the root and chord type.
 */
export function getChordPitches(root: Pitch, chordType: Exclude<ChordType, 'none'>): Pitch[] {
  const intervals = CHORD_INTERVALS[chordType];
  const rootSemitone = STEP_TO_SEMITONE[root.step] + (root.alter ?? 0);
  const rootMidi = root.octave * 12 + rootSemitone;

  return intervals.map(interval => {
    const midi = rootMidi + interval;
    const octave = Math.floor(midi / 12);
    const semitone = midi % 12;
    const chromaticNote = CHROMATIC_NOTES[semitone];

    if (chromaticNote.length === 1) {
      return { step: chromaticNote as Pitch['step'], octave, alter: 0 };
    } else {
      return { step: chromaticNote[0] as Pitch['step'], octave, alter: 1 };
    }
  });
}

/**
 * Calculate duration in seconds based on tempo.
 */
export function durationToSeconds(duration: Duration, tempo: number = 120): number {
  const quarterNoteSecs = 60 / tempo;
  const wholeNoteSecs = quarterNoteSecs * 4;
  return (duration.numerator / duration.denominator) * wholeNoteSecs;
}

/**
 * Calculate total duration of elements (as fraction of whole note).
 * Properly handles tuplets by calculating their actual time duration.
 */
export function getTotalDuration(elements: MeasureElement[]): number {
  return elements.reduce((sum, el) => {
    if (el.type === 'tuplet') {
      // Calculate tuplet duration: sum written durations, then apply ratio
      // Example: triplet of 3 eighth notes (3 × 1/8) in time of 2 (ratio 3:2)
      // Actual duration = (3/8) × (2/3) = 1/4
      const tuplet = el as Tuplet;
      const writtenSum = tuplet.elements.reduce((tupletSum, tupletEl) => {
        return tupletSum + tupletEl.duration.numerator / tupletEl.duration.denominator;
      }, 0);
      // Actual duration = written × (normal / actual)
      return sum + writtenSum * (tuplet.ratio.normal / tuplet.ratio.actual);
    }
    return sum + el.duration.numerator / el.duration.denominator;
  }, 0);
}

/**
 * Check if a measure is full based on time signature.
 */
export function isMeasureFull(
  elements: MeasureElement[],
  timeSignature: { numerator: number; denominator: number }
): boolean {
  const currentDuration = getTotalDuration(elements);
  const maxDuration = timeSignature.numerator / timeSignature.denominator;
  return currentDuration >= maxDuration - 0.001; // Small epsilon for floating point
}

/**
 * Apply dotted duration modifier.
 */
export function applyDot(duration: Duration): Duration {
  return {
    numerator: duration.numerator * 3,
    denominator: duration.denominator * 2,
  };
}
