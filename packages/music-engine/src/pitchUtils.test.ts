// Jest globals are available automatically
import {
  pitchToMidi,
  midiToPitch,
  shiftPitchBySemitones,
  shiftPitchByStep,
  isPitchInRange,
  DEFAULT_PITCH_RANGE,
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
    it('shifts C4 up one step to D4', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchByStep(c4, 1);
      expect(result.step).toBe('D');
      expect(result.octave).toBe(4);
    });

    it('shifts C4 down one step to B3', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchByStep(c4, -1);
      expect(result.step).toBe('B');
      expect(result.octave).toBe(3);
    });

    it('shifts B4 up one step to C5', () => {
      const b4: Pitch = { step: 'B', octave: 4, alter: 0 };
      const result = shiftPitchByStep(b4, 1);
      expect(result.step).toBe('C');
      expect(result.octave).toBe(5);
    });

    it('preserves accidentals when shifting', () => {
      const cSharp4: Pitch = { step: 'C', octave: 4, alter: 1 };
      const result = shiftPitchByStep(cSharp4, 1);
      expect(result.step).toBe('D');
      expect(result.alter).toBe(1); // D#
      expect(result.octave).toBe(4);
    });

    it('shifts by multiple steps', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      const result = shiftPitchByStep(c4, 4); // C -> D -> E -> F -> G
      expect(result.step).toBe('G');
      expect(result.octave).toBe(4);
    });

    it('shifts down by multiple steps with octave change', () => {
      const d4: Pitch = { step: 'D', octave: 4, alter: 0 };
      const result = shiftPitchByStep(d4, -3); // D -> C -> B -> A
      expect(result.step).toBe('A');
      expect(result.octave).toBe(3);
    });

    it('stops at range minimum (returns original pitch)', () => {
      const c3: Pitch = { step: 'C', octave: 3, alter: 0 }; // At min of default range
      const result = shiftPitchByStep(c3, -1);
      // Should return original since going lower would exit range
      expect(result.step).toBe('C');
      expect(result.octave).toBe(3);
    });

    it('stops at range maximum (returns original pitch)', () => {
      const a6: Pitch = { step: 'A', octave: 6, alter: 0 }; // At max of default range
      const result = shiftPitchByStep(a6, 1);
      // Should return original since going higher would exit range
      expect(result.step).toBe('A');
      expect(result.octave).toBe(6);
    });

    it('allows unlimited range when range is null', () => {
      const c0: Pitch = { step: 'C', octave: 0, alter: 0 };
      const result = shiftPitchByStep(c0, -5, null);
      // Should clamp at MIDI bounds
      expect(result.step).toBe('C');
      expect(result.octave).toBe(0);
    });
  });

  describe('isPitchInRange', () => {
    it('returns true for pitch within default range', () => {
      const c4: Pitch = { step: 'C', octave: 4, alter: 0 };
      expect(isPitchInRange(c4)).toBe(true);
    });

    it('returns true for pitch at range boundaries', () => {
      const c3: Pitch = { step: 'C', octave: 3, alter: 0 }; // min
      const a6: Pitch = { step: 'A', octave: 6, alter: 0 }; // max
      expect(isPitchInRange(c3)).toBe(true);
      expect(isPitchInRange(a6)).toBe(true);
    });

    it('returns false for pitch below range', () => {
      const b2: Pitch = { step: 'B', octave: 2, alter: 0 };
      expect(isPitchInRange(b2)).toBe(false);
    });

    it('returns false for pitch above range', () => {
      const b6: Pitch = { step: 'B', octave: 6, alter: 0 };
      expect(isPitchInRange(b6)).toBe(false);
    });

    it('works with custom range', () => {
      const customRange = {
        min: { step: 'A' as const, octave: 2 },
        max: { step: 'C' as const, octave: 5 },
      };
      expect(isPitchInRange({ step: 'C', octave: 4, alter: 0 }, customRange)).toBe(true);
      expect(isPitchInRange({ step: 'D', octave: 5, alter: 0 }, customRange)).toBe(false);
    });
  });
});
