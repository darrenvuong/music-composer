import { describe, it, expect } from 'vitest';
import {
  pitchToVexFlowKey,
  pitchToString,
  pitchToMidi,
  linePositionToPitch,
  keySignatureToVexFlow,
} from 'music-engine';

describe('pitchToVexFlowKey', () => {
  it('converts natural pitch', () => {
    expect(pitchToVexFlowKey({ step: 'C', octave: 4, alter: 0 })).toBe('c/4');
    expect(pitchToVexFlowKey({ step: 'G', octave: 5, alter: 0 })).toBe('g/5');
  });

  it('converts sharp pitch', () => {
    expect(pitchToVexFlowKey({ step: 'F', octave: 4, alter: 1 })).toBe('f#/4');
    expect(pitchToVexFlowKey({ step: 'C', octave: 5, alter: 1 })).toBe('c#/5');
  });

  it('converts flat pitch', () => {
    expect(pitchToVexFlowKey({ step: 'B', octave: 4, alter: -1 })).toBe('bb/4');
    expect(pitchToVexFlowKey({ step: 'E', octave: 3, alter: -1 })).toBe('eb/3');
  });

  it('converts double sharp pitch', () => {
    expect(pitchToVexFlowKey({ step: 'F', octave: 4, alter: 2 })).toBe('f##/4');
    expect(pitchToVexFlowKey({ step: 'C', octave: 5, alter: 2 })).toBe('c##/5');
  });

  it('converts double flat pitch', () => {
    expect(pitchToVexFlowKey({ step: 'B', octave: 4, alter: -2 })).toBe('bbb/4');
    expect(pitchToVexFlowKey({ step: 'A', octave: 3, alter: -2 })).toBe('abb/3');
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
    expect(pitchToString({ step: 'G', octave: 5, alter: 2 })).toBe('G##5');
  });

  it('converts double flat pitch', () => {
    expect(pitchToString({ step: 'B', octave: 4, alter: -2 })).toBe('Bbb4');
    expect(pitchToString({ step: 'A', octave: 3, alter: -2 })).toBe('Abb3');
  });
});

describe('pitchToMidi', () => {
  it('converts C4 to MIDI 60', () => {
    expect(pitchToMidi({ step: 'C', octave: 4, alter: 0 })).toBe(60);
  });

  it('converts A4 to MIDI 69 (concert pitch)', () => {
    expect(pitchToMidi({ step: 'A', octave: 4, alter: 0 })).toBe(69);
  });

  it('handles sharps', () => {
    expect(pitchToMidi({ step: 'C', octave: 4, alter: 1 })).toBe(61); // C#4
  });

  it('handles flats', () => {
    expect(pitchToMidi({ step: 'D', octave: 4, alter: -1 })).toBe(61); // Db4 = C#4
  });

  it('handles double sharps', () => {
    expect(pitchToMidi({ step: 'C', octave: 4, alter: 2 })).toBe(62); // C##4 = D4
  });

  it('handles double flats', () => {
    expect(pitchToMidi({ step: 'D', octave: 4, alter: -2 })).toBe(60); // Dbb4 = C4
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
    // Above max
    const highPitch = linePositionToPitch(-10);
    expect(highPitch.step).toBe('C');
    expect(highPitch.octave).toBe(7);

    // Below min
    const lowPitch = linePositionToPitch(15);
    expect(lowPitch.step).toBe('G');
    expect(lowPitch.octave).toBe(2);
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
