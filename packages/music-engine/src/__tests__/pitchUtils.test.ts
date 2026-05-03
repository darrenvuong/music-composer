import {
  pitchToMidi,
  midiToPitch,
  shiftPitchBySemitones,
  shiftPitchByStep,
  shiftPitchDiatonic,
  diatonicDistance,
  isMidiInRange,
  isPitchInRange,
  parseNoteName,
  parsePitchRange,
  pitchToString,
  pitchToVexFlowKey,
  linePositionToPitch,
  keySignatureToVexFlow,
} from '..';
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

    it('handles double sharps (C##4 → D4)', () => {
      expect(pitchToMidi({ step: 'C', octave: 4, alter: 2 })).toBe(62);
    });

    it('handles double flats (Dbb4 → C4)', () => {
      expect(pitchToMidi({ step: 'D', octave: 4, alter: -2 })).toBe(60);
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
      expect(result.alter).toBe(1);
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
    const pianoRange = { low: 21, high: 108 };
    const timpaniRange = { low: 38, high: 60 };

    it('shifts C4 up one step to D4', () => {
      const result = shiftPitchByStep({ step: 'C', octave: 4, alter: 0 }, 1, pianoRange);
      expect(result.step).toBe('D');
      expect(result.octave).toBe(4);
    });

    it('shifts C4 down one step to B3', () => {
      const result = shiftPitchByStep({ step: 'C', octave: 4, alter: 0 }, -1, pianoRange);
      expect(result.step).toBe('B');
      expect(result.octave).toBe(3);
    });

    it('shifts B4 up one step to C5', () => {
      const result = shiftPitchByStep({ step: 'B', octave: 4, alter: 0 }, 1, pianoRange);
      expect(result.step).toBe('C');
      expect(result.octave).toBe(5);
    });

    it('preserves accidentals when shifting', () => {
      const result = shiftPitchByStep({ step: 'C', octave: 4, alter: 1 }, 1, pianoRange);
      expect(result.step).toBe('D');
      expect(result.alter).toBe(1);
      expect(result.octave).toBe(4);
    });

    it('shifts by multiple steps', () => {
      const result = shiftPitchByStep({ step: 'C', octave: 4, alter: 0 }, 4, pianoRange);
      expect(result.step).toBe('G');
      expect(result.octave).toBe(4);
    });

    it('shifts down by multiple steps with octave change', () => {
      const result = shiftPitchByStep({ step: 'D', octave: 4, alter: 0 }, -3, pianoRange);
      expect(result.step).toBe('A');
      expect(result.octave).toBe(3);
    });

    it('stops at range minimum (returns original pitch)', () => {
      const result = shiftPitchByStep({ step: 'D', octave: 2, alter: 0 }, -1, timpaniRange);
      expect(result.step).toBe('D');
      expect(result.octave).toBe(2);
    });

    it('stops at range maximum (returns original pitch)', () => {
      const result = shiftPitchByStep({ step: 'C', octave: 4, alter: 0 }, 1, timpaniRange);
      expect(result.step).toBe('C');
      expect(result.octave).toBe(4);
    });
  });

  describe('isPitchInRange', () => {
    const timpaniRange = { low: 38, high: 60 };

    it('returns true for pitch within range', () => {
      expect(isPitchInRange({ step: 'G', octave: 3, alter: 0 }, timpaniRange)).toBe(true);
    });

    it('returns true for pitch at range boundaries', () => {
      expect(isPitchInRange({ step: 'D', octave: 2, alter: 0 }, timpaniRange)).toBe(true);
      expect(isPitchInRange({ step: 'C', octave: 4, alter: 0 }, timpaniRange)).toBe(true);
    });

    it('returns false for pitch below range', () => {
      expect(isPitchInRange({ step: 'C', octave: 2, alter: 0 }, timpaniRange)).toBe(false);
    });

    it('returns false for pitch above range', () => {
      expect(isPitchInRange({ step: 'D', octave: 4, alter: 0 }, timpaniRange)).toBe(false);
    });
  });

  describe('isMidiInRange', () => {
    const timpaniRange = { low: 38, high: 60 };

    it('returns true at and inside the range', () => {
      expect(isMidiInRange(38, timpaniRange)).toBe(true);
      expect(isMidiInRange(50, timpaniRange)).toBe(true);
      expect(isMidiInRange(60, timpaniRange)).toBe(true);
    });

    it('returns false outside the range', () => {
      expect(isMidiInRange(37, timpaniRange)).toBe(false);
      expect(isMidiInRange(61, timpaniRange)).toBe(false);
    });
  });

  describe('shiftPitchDiatonic', () => {
    it('shifts within an octave (C up 2 → E)', () => {
      const result = shiftPitchDiatonic({ step: 'C', octave: 4, alter: 0 }, 2);
      expect(result).toEqual({ step: 'E', octave: 4, alter: 0 });
    });

    it('wraps up across an octave boundary (B up 1 → C+1)', () => {
      const result = shiftPitchDiatonic({ step: 'B', octave: 4, alter: 0 }, 1);
      expect(result).toEqual({ step: 'C', octave: 5, alter: 0 });
    });

    it('wraps down across an octave boundary (C down 1 → B-1)', () => {
      const result = shiftPitchDiatonic({ step: 'C', octave: 4, alter: 0 }, -1);
      expect(result).toEqual({ step: 'B', octave: 3, alter: 0 });
    });

    it('shifts by an octave (7 steps) and clears the alter', () => {
      const result = shiftPitchDiatonic({ step: 'D', octave: 3, alter: 1 }, 7);
      expect(result).toEqual({ step: 'D', octave: 4, alter: 0 });
    });

    it('handles large negative shifts (3 octaves down)', () => {
      const result = shiftPitchDiatonic({ step: 'C', octave: 5, alter: 0 }, -21);
      expect(result).toEqual({ step: 'C', octave: 2, alter: 0 });
    });
  });

  describe('diatonicDistance', () => {
    it('returns 0 for the same step + octave (alter ignored)', () => {
      const a = { step: 'C', octave: 4, alter: 0 } as const;
      const b = { step: 'C', octave: 4, alter: 1 } as const;
      expect(diatonicDistance(a, b)).toBe(0);
    });

    it('counts steps within an octave (C → G is +4)', () => {
      const c4 = { step: 'C', octave: 4, alter: 0 } as const;
      const g4 = { step: 'G', octave: 4, alter: 0 } as const;
      expect(diatonicDistance(c4, g4)).toBe(4);
    });

    it('returns 7 for one octave up', () => {
      const c4 = { step: 'C', octave: 4, alter: 0 } as const;
      const c5 = { step: 'C', octave: 5, alter: 0 } as const;
      expect(diatonicDistance(c4, c5)).toBe(7);
    });

    it('returns negative when target is below source', () => {
      const c5 = { step: 'C', octave: 5, alter: 0 } as const;
      const a4 = { step: 'A', octave: 4, alter: 0 } as const;
      expect(diatonicDistance(c5, a4)).toBe(-2);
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
      expect(parsePitchRange({ low: 'C4', high: 'C7' })).toEqual({ low: 60, high: 96 });
    });

    it('parses bass clef range', () => {
      expect(parsePitchRange({ low: 'C1', high: 'C4' })).toEqual({ low: 24, high: 60 });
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

  describe('pitchToString', () => {
    it('converts natural pitch', () => {
      expect(pitchToString({ step: 'C', octave: 4, alter: 0 })).toBe('C4');
      expect(pitchToString({ step: 'G', octave: 5, alter: 0 })).toBe('G5');
    });

    it('converts sharp pitch', () => {
      expect(pitchToString({ step: 'F', octave: 4, alter: 1 })).toBe('F#4');
    });

    it('converts flat pitch', () => {
      expect(pitchToString({ step: 'B', octave: 4, alter: -1 })).toBe('Bb4');
    });

    it('converts double sharp pitch', () => {
      expect(pitchToString({ step: 'F', octave: 4, alter: 2 })).toBe('F##4');
    });

    it('converts double flat pitch', () => {
      expect(pitchToString({ step: 'B', octave: 4, alter: -2 })).toBe('Bbb4');
    });
  });

  describe('pitchToVexFlowKey', () => {
    it('converts natural pitch', () => {
      expect(pitchToVexFlowKey({ step: 'C', octave: 4, alter: 0 })).toBe('c/4');
      expect(pitchToVexFlowKey({ step: 'G', octave: 5, alter: 0 })).toBe('g/5');
    });

    it('converts sharp pitch', () => {
      expect(pitchToVexFlowKey({ step: 'F', octave: 4, alter: 1 })).toBe('f#/4');
    });

    it('converts flat pitch', () => {
      expect(pitchToVexFlowKey({ step: 'B', octave: 4, alter: -1 })).toBe('bb/4');
    });

    it('converts double sharp pitch', () => {
      expect(pitchToVexFlowKey({ step: 'F', octave: 4, alter: 2 })).toBe('f##/4');
    });

    it('converts double flat pitch', () => {
      expect(pitchToVexFlowKey({ step: 'B', octave: 4, alter: -2 })).toBe('bbb/4');
    });
  });

  describe('linePositionToPitch', () => {
    it('converts middle C (position 5)', () => {
      const pitch = linePositionToPitch(5);
      expect(pitch.step).toBe('C');
      expect(pitch.octave).toBe(4);
    });

    it('converts top line (position 0) to F5', () => {
      const pitch = linePositionToPitch(0);
      expect(pitch.step).toBe('F');
      expect(pitch.octave).toBe(5);
    });

    it('snaps to nearest half position', () => {
      // 2.3 rounds to 2.5 (A4), 2.2 rounds to 2.0 (B4)
      const pitchA = linePositionToPitch(2.3);
      expect(pitchA.step).toBe('A');
      expect(pitchA.octave).toBe(4);

      const pitchB = linePositionToPitch(2.2);
      expect(pitchB.step).toBe('B');
      expect(pitchB.octave).toBe(4);
    });

    it('clamps to valid range', () => {
      expect(linePositionToPitch(-10)).toEqual(expect.objectContaining({ step: 'C', octave: 7 }));
      expect(linePositionToPitch(15)).toEqual(expect.objectContaining({ step: 'G', octave: 2 }));
    });
  });

  describe('keySignatureToVexFlow', () => {
    it('converts C major (0 fifths)', () => {
      expect(keySignatureToVexFlow(0)).toBe('C');
    });

    it('converts sharp keys', () => {
      expect(keySignatureToVexFlow(1)).toBe('G');
      expect(keySignatureToVexFlow(2)).toBe('D');
      expect(keySignatureToVexFlow(7)).toBe('C#');
    });

    it('converts flat keys', () => {
      expect(keySignatureToVexFlow(-1)).toBe('F');
      expect(keySignatureToVexFlow(-2)).toBe('Bb');
      expect(keySignatureToVexFlow(-7)).toBe('Cb');
    });

    it('returns C for invalid fifths', () => {
      expect(keySignatureToVexFlow(10)).toBe('C');
      expect(keySignatureToVexFlow(-10)).toBe('C');
    });
  });
});
