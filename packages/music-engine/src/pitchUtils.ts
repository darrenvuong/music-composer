/**
 * Pitch manipulation utilities.
 * Decoupled from the composition model for testability and reuse.
 */
import type { Pitch, ClefType } from 'types';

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

/**
 * Shift a pitch by diatonic steps without any range clamping.
 * Positive steps = higher pitch, negative = lower pitch.
 * Does not preserve accidentals — returned pitch always has alter 0.
 */
export function shiftPitchDiatonic(pitch: Pitch, steps: number): Pitch {
  const currentIndex = STEPS.indexOf(pitch.step);
  let newIndex = currentIndex + steps;
  let octaveAdjust = 0;

  while (newIndex < 0) {
    newIndex += 7;
    octaveAdjust--;
  }
  while (newIndex >= 7) {
    newIndex -= 7;
    octaveAdjust++;
  }

  return {
    step: STEPS[newIndex],
    octave: pitch.octave + octaveAdjust,
    alter: 0,
  };
}

/**
 * Calculate diatonic step distance between two pitches.
 * Returns positive if pitch2 is higher than pitch1.
 * Ignores accidentals — only considers step and octave.
 */
export function diatonicDistance(pitch1: Pitch, pitch2: Pitch): number {
  const index1 = STEPS.indexOf(pitch1.step);
  const index2 = STEPS.indexOf(pitch2.step);
  const octaveDiff = pitch2.octave - pitch1.octave;
  return octaveDiff * 7 + (index2 - index1);
}

// ============================================================================
// Clef-specific pitch utilities
// ============================================================================

/**
 * Clef reference pitches and middle line positions.
 * Middle line = staff line 2 (0-indexed from top, so line 0 is top line).
 */
export const CLEF_CONFIG: Record<ClefType, { referencePitch: string; referenceLine: number }> = {
  treble: { referencePitch: 'B4', referenceLine: 2 },   // B4 is middle line (treble clef)
  bass: { referencePitch: 'D3', referenceLine: 2 },     // D3 is middle line (bass clef)
  alto: { referencePitch: 'C4', referenceLine: 2 },     // C4 is middle line (viola clef)
  tenor: { referencePitch: 'A3', referenceLine: 2 },    // A3 is middle line (tenor clef)
  percussion: { referencePitch: 'B4', referenceLine: 2 }, // Use treble-like positioning
};

/**
 * Treble clef pitch mapping.
 * Line position 0 = top line (F5), Line 4 = bottom line (E4)
 * Negative = above staff (ledger lines), Positive > 4 = below staff
 */
export const TREBLE_CLEF_PITCHES: Record<number, Pitch> = {
  // High ledger lines (above staff)
  [-6]: { step: 'C', octave: 7, alter: 0 },
  [-5.5]: { step: 'B', octave: 6, alter: 0 },
  [-5]: { step: 'A', octave: 6, alter: 0 },
  [-4.5]: { step: 'G', octave: 6, alter: 0 },
  [-4]: { step: 'F', octave: 6, alter: 0 },
  [-3.5]: { step: 'E', octave: 6, alter: 0 },
  [-3]: { step: 'D', octave: 6, alter: 0 },
  [-2.5]: { step: 'C', octave: 6, alter: 0 },
  [-2]: { step: 'B', octave: 5, alter: 0 },
  [-1.5]: { step: 'A', octave: 5, alter: 0 },
  [-1]: { step: 'G', octave: 5, alter: 0 },
  [-0.5]: { step: 'F', octave: 5, alter: 0 },
  // Staff lines (0-4)
  [0]: { step: 'F', octave: 5, alter: 0 },     // Top line
  [0.5]: { step: 'E', octave: 5, alter: 0 },
  [1]: { step: 'D', octave: 5, alter: 0 },
  [1.5]: { step: 'C', octave: 5, alter: 0 },
  [2]: { step: 'B', octave: 4, alter: 0 },     // Middle line
  [2.5]: { step: 'A', octave: 4, alter: 0 },
  [3]: { step: 'G', octave: 4, alter: 0 },
  [3.5]: { step: 'F', octave: 4, alter: 0 },
  [4]: { step: 'E', octave: 4, alter: 0 },     // Bottom line
  // Low ledger lines (below staff)
  [4.5]: { step: 'D', octave: 4, alter: 0 },
  [5]: { step: 'C', octave: 4, alter: 0 },     // Middle C
  [5.5]: { step: 'B', octave: 3, alter: 0 },
  [6]: { step: 'A', octave: 3, alter: 0 },
  [6.5]: { step: 'G', octave: 3, alter: 0 },
  [7]: { step: 'F', octave: 3, alter: 0 },
  [7.5]: { step: 'E', octave: 3, alter: 0 },
  [8]: { step: 'D', octave: 3, alter: 0 },
  [8.5]: { step: 'C', octave: 3, alter: 0 },
  [9]: { step: 'B', octave: 2, alter: 0 },
  [9.5]: { step: 'A', octave: 2, alter: 0 },
  [10]: { step: 'G', octave: 2, alter: 0 },
};

/**
 * Bass clef pitch mapping.
 * Line position 0 = top line (A3), Line 4 = bottom line (G2)
 * Negative = above staff (ledger lines), Positive > 4 = below staff
 */
export const BASS_CLEF_PITCHES: Record<number, Pitch> = {
  // High ledger lines (above staff)
  [-6]: { step: 'E', octave: 5, alter: 0 },
  [-5.5]: { step: 'D', octave: 5, alter: 0 },
  [-5]: { step: 'C', octave: 5, alter: 0 },  // Middle C
  [-4.5]: { step: 'B', octave: 4, alter: 0 },
  [-4]: { step: 'A', octave: 4, alter: 0 },
  [-3.5]: { step: 'G', octave: 4, alter: 0 },
  [-3]: { step: 'F', octave: 4, alter: 0 },
  [-2.5]: { step: 'E', octave: 4, alter: 0 },
  [-2]: { step: 'D', octave: 4, alter: 0 },
  [-1.5]: { step: 'C', octave: 4, alter: 0 },
  [-1]: { step: 'B', octave: 3, alter: 0 },
  [-0.5]: { step: 'A', octave: 3, alter: 0 },
  // Staff lines (0-4)
  [0]: { step: 'A', octave: 3, alter: 0 },   // Top line
  [0.5]: { step: 'G', octave: 3, alter: 0 },
  [1]: { step: 'F', octave: 3, alter: 0 },
  [1.5]: { step: 'E', octave: 3, alter: 0 },
  [2]: { step: 'D', octave: 3, alter: 0 },   // Middle line
  [2.5]: { step: 'C', octave: 3, alter: 0 },
  [3]: { step: 'B', octave: 2, alter: 0 },
  [3.5]: { step: 'A', octave: 2, alter: 0 },
  [4]: { step: 'G', octave: 2, alter: 0 },   // Bottom line
  // Low ledger lines (below staff)
  [4.5]: { step: 'F', octave: 2, alter: 0 },
  [5]: { step: 'E', octave: 2, alter: 0 },
  [5.5]: { step: 'D', octave: 2, alter: 0 },
  [6]: { step: 'C', octave: 2, alter: 0 },
  [6.5]: { step: 'B', octave: 1, alter: 0 },
  [7]: { step: 'A', octave: 1, alter: 0 },
  [7.5]: { step: 'G', octave: 1, alter: 0 },
  [8]: { step: 'F', octave: 1, alter: 0 },
  [8.5]: { step: 'E', octave: 1, alter: 0 },
  [9]: { step: 'D', octave: 1, alter: 0 },
  [9.5]: { step: 'C', octave: 1, alter: 0 },
  [10]: { step: 'B', octave: 0, alter: 0 },
};

/**
 * Alto clef (viola clef) pitch mapping.
 * Line position 0 = top line (G4), Line 4 = bottom line (F3)
 * Middle line (2) = C4 (middle C)
 */
export const ALTO_CLEF_PITCHES: Record<number, Pitch> = {
  // High ledger lines (above staff)
  [-6]: { step: 'D', octave: 6, alter: 0 },
  [-5.5]: { step: 'C', octave: 6, alter: 0 },
  [-5]: { step: 'B', octave: 5, alter: 0 },
  [-4.5]: { step: 'A', octave: 5, alter: 0 },
  [-4]: { step: 'G', octave: 5, alter: 0 },
  [-3.5]: { step: 'F', octave: 5, alter: 0 },
  [-3]: { step: 'E', octave: 5, alter: 0 },
  [-2.5]: { step: 'D', octave: 5, alter: 0 },
  [-2]: { step: 'C', octave: 5, alter: 0 },
  [-1.5]: { step: 'B', octave: 4, alter: 0 },
  [-1]: { step: 'A', octave: 4, alter: 0 },
  [-0.5]: { step: 'G', octave: 4, alter: 0 },
  // Staff lines (0-4)
  [0]: { step: 'G', octave: 4, alter: 0 },   // Top line
  [0.5]: { step: 'F', octave: 4, alter: 0 },
  [1]: { step: 'E', octave: 4, alter: 0 },
  [1.5]: { step: 'D', octave: 4, alter: 0 },
  [2]: { step: 'C', octave: 4, alter: 0 },   // Middle line (middle C)
  [2.5]: { step: 'B', octave: 3, alter: 0 },
  [3]: { step: 'A', octave: 3, alter: 0 },
  [3.5]: { step: 'G', octave: 3, alter: 0 },
  [4]: { step: 'F', octave: 3, alter: 0 },   // Bottom line
  // Low ledger lines (below staff)
  [4.5]: { step: 'E', octave: 3, alter: 0 },
  [5]: { step: 'D', octave: 3, alter: 0 },
  [5.5]: { step: 'C', octave: 3, alter: 0 },
  [6]: { step: 'B', octave: 2, alter: 0 },
  [6.5]: { step: 'A', octave: 2, alter: 0 },
  [7]: { step: 'G', octave: 2, alter: 0 },
  [7.5]: { step: 'F', octave: 2, alter: 0 },
  [8]: { step: 'E', octave: 2, alter: 0 },
  [8.5]: { step: 'D', octave: 2, alter: 0 },
  [9]: { step: 'C', octave: 2, alter: 0 },
  [9.5]: { step: 'B', octave: 1, alter: 0 },
  [10]: { step: 'A', octave: 1, alter: 0 },
};

/**
 * Tenor clef pitch mapping.
 * Line position 0 = top line (E4), Line 4 = bottom line (D3)
 * Fourth line from bottom (line 1) = C4 (middle C)
 */
export const TENOR_CLEF_PITCHES: Record<number, Pitch> = {
  // High ledger lines (above staff)
  [-6]: { step: 'B', octave: 5, alter: 0 },
  [-5.5]: { step: 'A', octave: 5, alter: 0 },
  [-5]: { step: 'G', octave: 5, alter: 0 },
  [-4.5]: { step: 'F', octave: 5, alter: 0 },
  [-4]: { step: 'E', octave: 5, alter: 0 },
  [-3.5]: { step: 'D', octave: 5, alter: 0 },
  [-3]: { step: 'C', octave: 5, alter: 0 },
  [-2.5]: { step: 'B', octave: 4, alter: 0 },
  [-2]: { step: 'A', octave: 4, alter: 0 },
  [-1.5]: { step: 'G', octave: 4, alter: 0 },
  [-1]: { step: 'F', octave: 4, alter: 0 },
  [-0.5]: { step: 'E', octave: 4, alter: 0 },
  // Staff lines (0-4)
  [0]: { step: 'E', octave: 4, alter: 0 },   // Top line
  [0.5]: { step: 'D', octave: 4, alter: 0 },
  [1]: { step: 'C', octave: 4, alter: 0 },   // Middle C (fourth line from bottom)
  [1.5]: { step: 'B', octave: 3, alter: 0 },
  [2]: { step: 'A', octave: 3, alter: 0 },   // Middle line
  [2.5]: { step: 'G', octave: 3, alter: 0 },
  [3]: { step: 'F', octave: 3, alter: 0 },
  [3.5]: { step: 'E', octave: 3, alter: 0 },
  [4]: { step: 'D', octave: 3, alter: 0 },   // Bottom line
  // Low ledger lines (below staff)
  [4.5]: { step: 'C', octave: 3, alter: 0 },
  [5]: { step: 'B', octave: 2, alter: 0 },
  [5.5]: { step: 'A', octave: 2, alter: 0 },
  [6]: { step: 'G', octave: 2, alter: 0 },
  [6.5]: { step: 'F', octave: 2, alter: 0 },
  [7]: { step: 'E', octave: 2, alter: 0 },
  [7.5]: { step: 'D', octave: 2, alter: 0 },
  [8]: { step: 'C', octave: 2, alter: 0 },
  [8.5]: { step: 'B', octave: 1, alter: 0 },
  [9]: { step: 'A', octave: 1, alter: 0 },
  [9.5]: { step: 'G', octave: 1, alter: 0 },
  [10]: { step: 'F', octave: 1, alter: 0 },
};

/**
 * Map of clef types to their pitch lookup tables.
 */
const CLEF_PITCH_MAPS: Record<ClefType, Record<number, Pitch>> = {
  treble: TREBLE_CLEF_PITCHES,
  bass: BASS_CLEF_PITCHES,
  alto: ALTO_CLEF_PITCHES,
  tenor: TENOR_CLEF_PITCHES,
  percussion: TREBLE_CLEF_PITCHES, // Use treble as fallback for percussion
};

/**
 * Default pitches for each clef (used when position is out of range).
 */
const CLEF_DEFAULT_PITCHES: Record<ClefType, Pitch> = {
  treble: { step: 'C', octave: 4, alter: 0 },
  bass: { step: 'C', octave: 3, alter: 0 },
  alto: { step: 'C', octave: 4, alter: 0 },
  tenor: { step: 'A', octave: 3, alter: 0 },
  percussion: { step: 'C', octave: 4, alter: 0 },
};

/**
 * Convert a line position to a pitch for a given clef.
 * @param position - Line position (0 = top line, positive = down)
 * @param clef - The clef to use for pitch conversion (default: 'treble')
 */
export function linePositionToPitch(position: number, clef: ClefType = 'treble'): Pitch {
  const snapped = Math.round(position * 2) / 2;
  const clamped = Math.max(-6, Math.min(10, snapped));
  const pitchMap = CLEF_PITCH_MAPS[clef] ?? TREBLE_CLEF_PITCHES;
  const defaultPitch = CLEF_DEFAULT_PITCHES[clef] ?? { step: 'C', octave: 4, alter: 0 };
  return pitchMap[clamped] ?? defaultPitch;
}

/**
 * Convert Pitch to VexFlow key string (e.g., "c/4", "f#/5").
 */
export function pitchToVexFlowKey(pitch: Pitch): string {
  let note = pitch.step.toLowerCase();
  if (pitch.alter === 1) note += '#';
  else if (pitch.alter === 2) note += '##';
  else if (pitch.alter === -1) note += 'b';
  else if (pitch.alter === -2) note += 'bb';
  return `${note}/${pitch.octave}`;
}

/**
 * Convert key signature fifths to VexFlow key string.
 */
export function keySignatureToVexFlow(fifths: number): string {
  const keyMap: Record<number, string> = {
    [-7]: 'Cb', [-6]: 'Gb', [-5]: 'Db', [-4]: 'Ab',
    [-3]: 'Eb', [-2]: 'Bb', [-1]: 'F', [0]: 'C',
    [1]: 'G', [2]: 'D', [3]: 'A', [4]: 'E',
    [5]: 'B', [6]: 'F#', [7]: 'C#',
  };
  return keyMap[fifths] ?? 'C';
}

/**
 * Convert Pitch to display string (e.g., "C4", "F#5").
 */
export function pitchToString(pitch: Pitch): string {
  let note = pitch.step;
  if (pitch.alter === 1) note += '#';
  else if (pitch.alter === 2) note += '##';
  else if (pitch.alter === -1) note += 'b';
  else if (pitch.alter === -2) note += 'bb';
  return `${note}${pitch.octave}`;
}

/**
 * Parse a note name string (e.g., "C4", "F#5", "Bb3") into a Pitch object.
 */
export function parseNoteName(name: string): Pitch | null {
  const match = name.match(/^([A-G])(#{1,2}|b{1,2})?(\d+)$/);
  if (!match) return null;

  const step = match[1] as Pitch['step'];
  const accidental = match[2] ?? '';
  const octave = parseInt(match[3], 10);

  let alter: Pitch['alter'] = 0;
  if (accidental === '#') alter = 1;
  else if (accidental === '##') alter = 2;
  else if (accidental === 'b') alter = -1;
  else if (accidental === 'bb') alter = -2;

  return { step, octave, alter };
}

/** Pitch range as MIDI note numbers for fast comparison. */
export interface MidiPitchRange {
  low: number;
  high: number;
}

/**
 * Parse a string-based pitch range into MIDI numbers.
 * Returns null if either note name is invalid.
 */
export function parsePitchRange(range: { low: string; high: string }): MidiPitchRange | null {
  const low = parseNoteName(range.low);
  const high = parseNoteName(range.high);
  if (!low || !high) return null;
  return { low: pitchToMidi(low), high: pitchToMidi(high) };
}
