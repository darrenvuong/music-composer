/**
 * Music theory utilities for composition manipulation.
 * These functions are used by both web and mobile apps.
 */
import type { Pitch, Duration, MeasureElement, Tuplet, TimeSignature } from 'types';
import {
  CHORD_INTERVALS,
  CHROMATIC_NOTES,
  STEP_TO_SEMITONE,
  type ChordType,
} from './constants';

// Re-export ChordType for convenience
export type { ChordType };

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
  timeSignature: TimeSignature
): boolean {
  const currentDuration = getTotalDuration(elements);
  const maxDuration = timeSignature.numerator / timeSignature.denominator;
  return currentDuration >= maxDuration - 0.001; // Small epsilon for floating point
}

/**
 * Map fifths value to key name for major keys.
 */
export function fifthsToMajorKey(fifths: number): string {
  const keys: Record<string, string> = {
    '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab',
    '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C',
    '1': 'G', '2': 'D', '3': 'A', '4': 'E',
    '5': 'B', '6': 'F#', '7': 'C#',
  };
  return keys[String(fifths)] ?? 'C';
}

/**
 * Map fifths value to key name for minor keys.
 * Minor keys are relative to their parallel major.
 */
export function fifthsToMinorKey(fifths: number): string {
  const keys: Record<string, string> = {
    '-7': 'Ab', '-6': 'Eb', '-5': 'Bb', '-4': 'F',
    '-3': 'C', '-2': 'G', '-1': 'D', '0': 'A',
    '1': 'E', '2': 'B', '3': 'F#', '4': 'C#',
    '5': 'G#', '6': 'D#', '7': 'A#',
  };
  return keys[String(fifths)] ?? 'A';
}

/**
 * Apply dotted duration modifier.
 * Dotted note = 1.5x original duration = 3/2 ratio.
 */
export function applyDot(duration: Duration): Duration {
  return {
    numerator: duration.numerator * 3,
    denominator: duration.denominator * 2,
  };
}
