/**
 * Pitch manipulation utilities.
 * Decoupled from the composition model for testability and reuse.
 */
import type { Pitch } from 'types';

/** Note steps in order (C to B) */
const STEPS: Pitch['step'][] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/** Semitones from C for each step */
const STEP_SEMITONES: Record<Pitch['step'], number> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};

/**
 * Convert a pitch to MIDI note number (C4 = 60).
 */
export function pitchToMidi(pitch: Pitch): number {
  const semitone = STEP_SEMITONES[pitch.step] + (pitch.alter ?? 0);
  return (pitch.octave + 1) * 12 + semitone;
}

/**
 * Convert MIDI note number to pitch.
 * Preserves accidentals where sensible (prefers sharps for black keys).
 */
export function midiToPitch(midi: number): Pitch {
  const octave = Math.floor(midi / 12) - 1;
  const semitone = midi % 12;

  // Map semitones to steps with accidentals
  // White keys: 0=C, 2=D, 4=E, 5=F, 7=G, 9=A, 11=B
  // Black keys: 1=C#, 3=D#, 6=F#, 8=G#, 10=A#
  const SEMITONE_TO_PITCH: { step: Pitch['step']; alter: Pitch['alter'] }[] = [
    { step: 'C', alter: 0 },  // 0
    { step: 'C', alter: 1 },  // 1 (C#)
    { step: 'D', alter: 0 },  // 2
    { step: 'D', alter: 1 },  // 3 (D#)
    { step: 'E', alter: 0 },  // 4
    { step: 'F', alter: 0 },  // 5
    { step: 'F', alter: 1 },  // 6 (F#)
    { step: 'G', alter: 0 },  // 7
    { step: 'G', alter: 1 },  // 8 (G#)
    { step: 'A', alter: 0 },  // 9
    { step: 'A', alter: 1 },  // 10 (A#)
    { step: 'B', alter: 0 },  // 11
  ];

  const { step, alter } = SEMITONE_TO_PITCH[semitone];
  return { step, octave, alter };
}

/**
 * Shift a pitch by a number of semitones.
 * Positive = up, negative = down.
 */
export function shiftPitchBySemitones(pitch: Pitch, semitones: number): Pitch {
  const midi = pitchToMidi(pitch);
  const newMidi = Math.max(0, Math.min(127, midi + semitones));
  return midiToPitch(newMidi);
}

/** Default practical range for treble clef (avoids excessive ledger lines) */
export const DEFAULT_PITCH_RANGE = {
  min: { step: 'C' as Pitch['step'], octave: 3 },  // 2 ledger lines below staff
  max: { step: 'A' as Pitch['step'], octave: 6 },  // 3 ledger lines above staff
};

/**
 * Check if a pitch is within a given range.
 */
export function isPitchInRange(
  pitch: Pitch,
  range: { min: { step: Pitch['step']; octave: number }; max: { step: Pitch['step']; octave: number } } = DEFAULT_PITCH_RANGE
): boolean {
  const midi = pitchToMidi(pitch);
  const minMidi = pitchToMidi({ ...range.min, alter: 0 });
  const maxMidi = pitchToMidi({ ...range.max, alter: 0 });
  return midi >= minMidi && midi <= maxMidi;
}

/**
 * Shift a pitch by diatonic steps (white keys only, ignoring accidentals).
 * Positive = up, negative = down.
 * This is more intuitive for arrow key navigation.
 *
 * @param pitch - The pitch to shift
 * @param steps - Number of diatonic steps (positive = up, negative = down)
 * @param range - Optional pitch range to clamp to (defaults to practical treble clef range)
 */
export function shiftPitchByStep(
  pitch: Pitch,
  steps: number,
  range: { min: { step: Pitch['step']; octave: number }; max: { step: Pitch['step']; octave: number } } | null = DEFAULT_PITCH_RANGE
): Pitch {
  const currentStepIndex = STEPS.indexOf(pitch.step);
  let newStepIndex = currentStepIndex + steps;
  let octaveChange = 0;

  // Handle octave wrapping
  while (newStepIndex < 0) {
    newStepIndex += 7;
    octaveChange -= 1;
  }
  while (newStepIndex >= 7) {
    newStepIndex -= 7;
    octaveChange += 1;
  }

  const newOctave = pitch.octave + octaveChange;

  // Build candidate pitch
  const candidate: Pitch = {
    step: STEPS[newStepIndex],
    octave: newOctave,
    alter: pitch.alter ?? 0, // Preserve accidental
  };

  // If no range specified, just clamp to MIDI bounds
  if (!range) {
    if (newOctave < 0) return { step: 'C', octave: 0, alter: 0 };
    if (newOctave > 9) return { step: 'B', octave: 9, alter: 0 };
    return candidate;
  }

  // Clamp to range
  if (!isPitchInRange(candidate, range)) {
    // Return original pitch if out of range (don't move)
    return pitch;
  }

  return candidate;
}
