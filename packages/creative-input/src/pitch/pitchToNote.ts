import type { Pitch } from 'types';

/**
 * Note names in chromatic order starting from C.
 */
const NOTE_NAMES: Array<Pitch['step']> = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];

/**
 * Alterations for each chromatic note (0 = natural, 1 = sharp).
 */
const NOTE_ALTERS: Array<Pitch['alter']> = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

/**
 * Minimum MIDI note for vocal range (C2 = 36).
 */
const MIN_MIDI_NOTE = 36;

/**
 * Maximum MIDI note for vocal range (C6 = 84).
 */
const MAX_MIDI_NOTE = 84;

/**
 * Reference frequency for A4 (MIDI note 69).
 */
const A4_FREQUENCY = 440;

/**
 * MIDI note number for A4.
 */
const A4_MIDI = 69;

/**
 * Convert frequency to MIDI note number (can be fractional).
 */
function frequencyToMidiNote(frequencyHz: number): number {
  return 12 * Math.log2(frequencyHz / A4_FREQUENCY) + A4_MIDI;
}

/**
 * Convert frequency in Hz to a Pitch.
 * Returns null for invalid or out-of-range frequencies.
 *
 * @param frequencyHz - Frequency in Hz
 * @returns Pitch or null if invalid/out-of-range
 */
export function frequencyToPitch(frequencyHz: number): Pitch | null {
  // Validate input
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
    return null;
  }

  // Convert to MIDI note
  const midiFloat = frequencyToMidiNote(frequencyHz);
  const midiNote = Math.round(midiFloat);

  // Check vocal range bounds
  if (midiNote < MIN_MIDI_NOTE || midiNote > MAX_MIDI_NOTE) {
    return null;
  }

  // Calculate pitch components
  // MIDI note 0 = C-1, so octave = floor((midi) / 12) - 1
  const octave = Math.floor(midiNote / 12) - 1;
  const pitchClass = midiNote % 12;

  return {
    step: NOTE_NAMES[pitchClass],
    octave,
    alter: NOTE_ALTERS[pitchClass],
  };
}

/**
 * Get cents deviation from nearest note.
 * Returns value between -50 and +50 cents.
 *
 * @param frequencyHz - Frequency in Hz
 * @returns Cents deviation (-50 to +50), or 0 for invalid input
 */
export function getCentsDeviation(frequencyHz: number): number {
  // Validate input
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
    return 0;
  }

  const midiFloat = frequencyToMidiNote(frequencyHz);
  const midiRounded = Math.round(midiFloat);

  // Cents = (fractional part of MIDI) * 100
  // If midiFloat = 69.2, then deviation = 0.2 * 100 = 20 cents
  const deviation = (midiFloat - midiRounded) * 100;

  return deviation;
}
