/**
 * Pitch & Duration Utility Performance Benchmarks
 *
 * Benchmarks hot-path functions used throughout the MIDI pipeline:
 * pitch conversion, transposition, and duration calculations.
 */
import { bench, describe } from 'vitest';
import { pitchToMidi, midiToPitch, pitchToString, shiftPitchBySemitones } from '../../pitchUtils';
import { durationToBeats, durationToSeconds } from '../../duration';
import type { Pitch, Duration } from 'types';

describe('Pitch Utility Performance', () => {
  const testPitch: Pitch = { step: 'C', octave: 4, alter: 0 };
  const testPitchSharp: Pitch = { step: 'F', octave: 5, alter: 1 };

  bench('pitchToMidi (C4)', () => {
    pitchToMidi(testPitch);
  });

  bench('pitchToMidi (F#5)', () => {
    pitchToMidi(testPitchSharp);
  });

  bench('midiToPitch (60)', () => {
    midiToPitch(60);
  });

  bench('pitchToString (C4)', () => {
    pitchToString(testPitch);
  });

  bench('shiftPitchBySemitones (+7)', () => {
    shiftPitchBySemitones(testPitch, 7);
  });

  bench('88 pitch conversions (full piano range)', () => {
    for (let midi = 21; midi <= 108; midi++) {
      const pitch = midiToPitch(midi);
      pitchToMidi(pitch);
    }
  });
});

describe('Duration Utility Performance', () => {
  const quarter: Duration = { numerator: 1, denominator: 4 };
  const dotted: Duration = { numerator: 3, denominator: 8 };

  bench('durationToBeats (quarter)', () => {
    durationToBeats(quarter);
  });

  bench('durationToSeconds (quarter, 120 BPM)', () => {
    durationToSeconds(quarter, 120);
  });

  bench('durationToBeats (dotted eighth)', () => {
    durationToBeats(dotted);
  });
});
