// Jest globals are available automatically
import {
  pitchToMidi,
  midiToPitch,
  shiftPitchBySemitones,
  shiftPitchByStep,
  isPitchInRange,
  parseNoteName,
  parsePitchRange,
} from './pitchUtils';
import type { Pitch } from 'types';

describe('pitchUtils', () => {
  describe('pitchToMidi', () => {
    it('converts C4 to MIDI 60', () => {
      expect(pitchToMidi({ step: 'C', octave: 4, alter: 0 })).toBe(60);
    });

    it('converts A4 to MIDI 69', () => {
      expect(pitchToMidi({ step: 'A', octave: 4, alter: 0 })).toBe(69);
    });

    it('converts C#4 to MIDI 61', () => {
      expect(pitchToMidi({ step: 'C', octave: 4, alter: 1 })).toBe(61);
    });

    it('converts Bb3 to MIDI 58', () => {
      expect(pitchToMidi({ step: 'B', octave: 3, alter: -1 })).toBe(58);
    });

    it('converts C0 to MIDI 12', () => {
      expect(pitchToMidi({ step: 'C', octave: 0, alter: 0 })).toBe(12);
    });
  });

  describe('midiToPitch', () => {
    it('converts MIDI 60 to C4', () => {
      const pitch = midiToPitch(60);
      expect(pitch.step).toBe('C');
      expect(pitch.octave).toBe(4);
      expect(pitch.alter).toBe(0);
    });

    it('converts MIDI 61 to C#4', () => {
      const pitch = midiToPitch(61);
      expect(pitch.step).toBe('C');
      expect(pitch.octave).toBe(4);
      expect(pitch.alter).toBe(1);
    });

    it('converts MIDI 69 to A4', () => {
      const pitch = midiToPitch(69);
      expect(pitch.step).toBe('A');
      expect(pitch.octave).toBe(4);
      expect(pitch.alter).toBe(0);
    });

    it('handles octave boundaries correctly', () => {
      // B4 = MIDI 71, C5 = MIDI 72
      expect(midiToPitch(71).step).toBe('B');
      expect(midiToPitch(71).octave).toBe(4);
      expect(midiToPitch(72).step).toBe('C');
      expect(midiToPitch(72).octave).toBe(5);
    });
  });

  describe('shiftPitchBySemitones', () => {
    it('shifts up by one semitone', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchBySemitones(c4, 1);
      expect(result.step).toBe('C');
      expect(result.alter).toBe(1); // C#
      expect(result.octave).toBe(4);
    });

    it('shifts down by one semitone', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchBySemitones(c4, -1);
      expect(result.step).toBe('B');
      expect(result.octave).toBe(3);
    });

    it('shifts up an octave (12 semitones)', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchBySemitones(c4, 12);
      expect(result.step).toBe('C');
      expect(result.octave).toBe(5);
    });

    it('clamps at MIDI 0', () => {
      const c0: Pitch = { step: 'C', octave: 0, alter: 0 };
      const result = shiftPitchBySemitones(c0, -100);
      expect(pitchToMidi(result)).toBeGreaterThanOrEqual(0);
    });

    it('clamps at MIDI 127', () => {
      const c9: Pitch = { step: 'C', octave: 9, alter: 0 };
      const result = shiftPitchBySemitones(c9, 100);
      expect(pitchToMidi(result)).toBeLessThanOrEqual(127);
    });
  });

  describe('shiftPitchByStep', () => {
    // Piano range: A0 (MIDI 21) to C8 (MIDI 108)
    const pianoRange = { low: 21, high: 108 };
    // Timpani range: D2 (MIDI 38) to C4 (MIDI 60)
    const timpaniRange = { low: 38, high: 60 };

    it('shifts C4 up one step to D4', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchByStep(c4, 1, pianoRange);
      expect(result.step).toBe('D');
      expect(result.octave).toBe(4);
    });

    it('shifts C4 down one step to B3', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchByStep(c4, -1, pianoRange);
      expect(result.step).toBe('B');
      expect(result.octave).toBe(3);
    });

    it('shifts B4 up one step to C5', () => {
      const b4: Pitch = { step: 'B', octave: 4, alter: 0 };
      const result = shiftPitchByStep(b4, 1, pianoRange);
      expect(result.step).toBe('C');
      expect(result.octave).toBe(5);
    });

    it('preserves accidentals when shifting', () => {
      const cSharp4: Pitch = { step: 'C', octave: 4, alter: 1 };
      const result = shiftPitchByStep(cSharp4, 1, pianoRange);
      expect(result.step).toBe('D');
      expect(result.alter).toBe(1); // D#
      expect(result.octave).toBe(4);
    });

    it('shifts by multiple steps', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchByStep(c4, 4, pianoRange); // C -> D -> E -> F -> G
      expect(result.step).toBe('G');
      expect(result.octave).toBe(4);
    });

    it('shifts down by multiple steps with octave change', () => {
      const d4: Pitch = { step: 'D', octave: 4, alter: 0 };
      const result = shiftPitchByStep(d4, -3, pianoRange); // D -> C -> B -> A
      expect(result.step).toBe('A');
      expect(result.octave).toBe(3);
    });

    it('stops at range minimum (returns original pitch)', () => {
      const d2: Pitch = { step: 'D', octave: 2, alter: 0 }; // At min of timpani range
      const result = shiftPitchByStep(d2, -1, timpaniRange);
      expect(result.step).toBe('D');
      expect(result.octave).toBe(2);
    });

    it('stops at range maximum (returns original pitch)', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 }; // At max of timpani range
      const result = shiftPitchByStep(c4, 1, timpaniRange);
      expect(result.step).toBe('C');
      expect(result.octave).toBe(4);
    });
  });

  describe('isPitchInRange', () => {
    // Timpani range: D2 (MIDI 38) to C4 (MIDI 60)
    const timpaniRange = { low: 38, high: 60 };

    it('returns true for pitch within range', () => {
      const g3: Pitch = { step: 'G', octave: 3, alter: 0 };
      expect(isPitchInRange(g3, timpaniRange)).toBe(true);
    });

    it('returns true for pitch at range boundaries', () => {
      const d2: Pitch = { step: 'D', octave: 2, alter: 0 }; // low
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 }; // high
      expect(isPitchInRange(d2, timpaniRange)).toBe(true);
      expect(isPitchInRange(c4, timpaniRange)).toBe(true);
    });

    it('returns false for pitch below range', () => {
      const c2: Pitch = { step: 'C', octave: 2, alter: 0 };
      expect(isPitchInRange(c2, timpaniRange)).toBe(false);
    });

    it('returns false for pitch above range', () => {
      const d4: Pitch = { step: 'D', octave: 4, alter: 0 };
      expect(isPitchInRange(d4, timpaniRange)).toBe(false);
    });
  });

  describe('parseNoteName', () => {
    it('parses simple note names', () => {
      expect(parseNoteName('C4')).toEqual({ step: 'C', octave: 4, alter: 0 });
      expect(parseNoteName('A3')).toEqual({ step: 'A', octave: 3, alter: 0 });
      expect(parseNoteName('G7')).toEqual({ step: 'G', octave: 7, alter: 0 });
    });

    it('parses sharps', () => {
      expect(parseNoteName('F#5')).toEqual({ step: 'F', octave: 5, alter: 1 });
      expect(parseNoteName('C##4')).toEqual({ step: 'C', octave: 4, alter: 2 });
    });

    it('parses flats', () => {
      expect(parseNoteName('Bb3')).toEqual({ step: 'B', octave: 3, alter: -1 });
      expect(parseNoteName('Ebb2')).toEqual({ step: 'E', octave: 2, alter: -2 });
    });

    it('parses edge octaves', () => {
      expect(parseNoteName('A0')).toEqual({ step: 'A', octave: 0, alter: 0 });
      expect(parseNoteName('C8')).toEqual({ step: 'C', octave: 8, alter: 0 });
    });

    it('returns null for invalid input', () => {
      expect(parseNoteName('')).toBeNull();
      expect(parseNoteName('X4')).toBeNull();
      expect(parseNoteName('C')).toBeNull();
      expect(parseNoteName('4C')).toBeNull();
      expect(parseNoteName('hello')).toBeNull();
    });
  });

  describe('parsePitchRange', () => {
    it('parses a valid range to MIDI numbers', () => {
      const range = parsePitchRange({ low: 'C4', high: 'C7' });
      expect(range).toEqual({ low: 60, high: 96 });
    });

    it('parses bass clef range', () => {
      const range = parsePitchRange({ low: 'C1', high: 'C4' });
      expect(range).toEqual({ low: 24, high: 60 });
    });

    it('handles accidentals in range', () => {
      const range = parsePitchRange({ low: 'Bb3', high: 'F#6' });
      expect(range).not.toBeNull();
      expect(range!.low).toBe(pitchToMidi({ step: 'B', octave: 3, alter: -1 }));
      expect(range!.high).toBe(pitchToMidi({ step: 'F', octave: 6, alter: 1 }));
    });

    it('returns null for invalid low note', () => {
      expect(parsePitchRange({ low: 'invalid', high: 'C4' })).toBeNull();
    });

    it('returns null for invalid high note', () => {
      expect(parsePitchRange({ low: 'C4', high: 'invalid' })).toBeNull();
    });
  });
});
