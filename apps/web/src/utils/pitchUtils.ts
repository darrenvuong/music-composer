import type { Pitch } from 'types';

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
 * Convert a line position to a pitch.
 */
export function linePositionToPitch(position: number): Pitch {
  const snapped = Math.round(position * 2) / 2;
  const clamped = Math.max(-6, Math.min(10, snapped));
  return TREBLE_CLEF_PITCHES[clamped] ?? { step: 'C', octave: 4, alter: 0 };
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
 * Convert Pitch to MIDI note number.
 */
export function pitchToMidi(pitch: Pitch): number {
  const noteOffsets: Record<string, number> = {
    'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11
  };
  const offset = noteOffsets[pitch.step] ?? 0;
  const alter = pitch.alter ?? 0;
  return 12 * (pitch.octave + 1) + offset + alter;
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
