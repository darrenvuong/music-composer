/**
 * Key Detection Accuracy Tests
 *
 * Tests key signature inference accuracy against known reference keys.
 * Uses programmatic MIDI fixtures with controlled pitch content to verify
 * the Krumhansl-Schmuckler key detection algorithm.
 *
 * Produces numeric accuracy scores for regression tracking.
 */

import { Midi } from '@tonejs/midi';
import { transcribeMidi } from '../../transcriber';
import {
  generateKeyChangeMidi,
} from '../fixtures/generators';

/**
 * Generate a simple 4-note ascending scale for a given major key.
 * Uses tonic, 2nd, 3rd, 5th (the most characteristic scale degrees)
 * plus repeats to reinforce the key center.
 *
 * @param rootMidi The MIDI note number for the key's tonic
 * @returns ArrayBuffer of a MIDI file with the scale
 */
function generateMajorKeyMidi(rootMidi: number): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4] as [number, number],
  });

  const track = midi.addTrack();
  track.name = 'Scale';

  // Major scale intervals from root: [0, 2, 4, 5, 7, 9, 11, 12]
  const intervals = [0, 2, 4, 5, 7, 9, 11, 12];

  // Play two octaves of the scale to give the key detector enough data
  let time = 0;
  for (let octave = 0; octave < 2; octave++) {
    for (const interval of intervals) {
      track.addNote({
        midi: rootMidi + interval + (octave * 12),
        time,
        duration: 0.4,
        velocity: 0.7,
      });
      time += 0.5;
    }
  }

  // Repeat tonic and fifth for emphasis
  track.addNote({ midi: rootMidi, time, duration: 1.0, velocity: 0.8 });
  time += 1;
  track.addNote({ midi: rootMidi + 7, time, duration: 1.0, velocity: 0.75 });
  time += 1;
  track.addNote({ midi: rootMidi, time, duration: 1.0, velocity: 0.8 });

  return midi.toArray().buffer;
}

/**
 * Map of major key names to their expected fifths values and root MIDI notes.
 */
const MAJOR_KEYS: Array<{
  name: string;
  rootMidi: number;
  expectedFifths: number;
}> = [
  { name: 'C major',  rootMidi: 60, expectedFifths: 0 },
  { name: 'G major',  rootMidi: 55, expectedFifths: 1 },   // G3
  { name: 'D major',  rootMidi: 62, expectedFifths: 2 },
  { name: 'A major',  rootMidi: 57, expectedFifths: 3 },   // A3
  { name: 'E major',  rootMidi: 64, expectedFifths: 4 },
  { name: 'B major',  rootMidi: 59, expectedFifths: 5 },   // B3
  { name: 'F# major', rootMidi: 66, expectedFifths: 6 },
  { name: 'Gb major', rootMidi: 66, expectedFifths: -6 },  // Enharmonic of F#; detector returns F# (6)
  { name: 'Db major', rootMidi: 61, expectedFifths: -5 },  // Detector now prefers Db over C#
  { name: 'Ab major', rootMidi: 56, expectedFifths: -4 },  // Ab3
  { name: 'Eb major', rootMidi: 63, expectedFifths: -3 },
  { name: 'Bb major', rootMidi: 58, expectedFifths: -2 },  // Bb3
  { name: 'F major',  rootMidi: 65, expectedFifths: -1 },
];

/**
 * Generate a simple natural minor scale for key detection.
 * Uses tonic through octave with natural minor intervals,
 * plus repeated tonic and fifth for emphasis.
 *
 * @param rootMidi The MIDI note number for the key's tonic
 * @returns ArrayBuffer of a MIDI file with the minor scale
 */
function generateMinorKeyMidi(rootMidi: number): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4] as [number, number],
  });

  const track = midi.addTrack();
  track.name = 'Minor Scale';

  // Natural minor intervals: [0, 2, 3, 5, 7, 8, 10, 12]
  const intervals = [0, 2, 3, 5, 7, 8, 10, 12];

  // Play two octaves of the scale
  let time = 0;
  for (let octave = 0; octave < 2; octave++) {
    for (const interval of intervals) {
      track.addNote({
        midi: rootMidi + interval + (octave * 12),
        time,
        duration: 0.4,
        velocity: 0.7,
      });
      time += 0.5;
    }
  }

  // Repeat tonic and fifth for emphasis
  track.addNote({ midi: rootMidi, time, duration: 1.0, velocity: 0.8 });
  time += 1;
  track.addNote({ midi: rootMidi + 7, time, duration: 1.0, velocity: 0.75 });
  time += 1;
  track.addNote({ midi: rootMidi, time, duration: 1.0, velocity: 0.8 });

  return midi.toArray().buffer;
}

/**
 * Map of minor key names to their expected fifths values and root MIDI notes.
 * fifths for minor keys: A minor = 0, E minor = 1, B minor = 2, etc.
 */
const MINOR_KEYS: Array<{
  name: string;
  rootMidi: number;
  expectedFifths: number;
}> = [
  { name: 'A minor',  rootMidi: 57, expectedFifths: 0 },   // A3
  { name: 'E minor',  rootMidi: 64, expectedFifths: 1 },
  { name: 'B minor',  rootMidi: 59, expectedFifths: 2 },   // B3
  { name: 'F# minor', rootMidi: 66, expectedFifths: 3 },
  { name: 'C# minor', rootMidi: 61, expectedFifths: 4 },
  { name: 'G# minor', rootMidi: 56, expectedFifths: 5 },   // Ab3
  { name: 'D minor',  rootMidi: 62, expectedFifths: -1 },
  { name: 'G minor',  rootMidi: 55, expectedFifths: -2 },  // G3
  { name: 'C minor',  rootMidi: 60, expectedFifths: -3 },
  { name: 'F minor',  rootMidi: 65, expectedFifths: -4 },
  { name: 'Bb minor', rootMidi: 58, expectedFifths: -5 },  // Bb3
  { name: 'Eb minor', rootMidi: 63, expectedFifths: -6 },
];

describe('Key Detection Accuracy', () => {
  describe('C major detection', () => {
    it('detects C major from C major scale content', () => {
      // Generate C major scale MIDI (first 8 notes from key change midi are C major)
      const buffer = generateMajorKeyMidi(60); // C4
      const result = transcribeMidi(buffer);

      // Key detection should identify C major
      expect(result.inferredKey.keySignature).toBeDefined();
      expect(result.inferredKey.keySignature?.fifths).toBe(0);
      expect(result.inferredKey.keySignature?.mode).toBe('major');
      expect(result.inferredKey.confidence).toBeGreaterThan(0.5);

      // Log score for tracking
      console.log(`C major detection: fifths=${result.inferredKey.keySignature?.fifths}, mode=${result.inferredKey.keySignature?.mode}, confidence=${result.inferredKey.confidence.toFixed(3)}`);
    });
  });

  describe('key detection with accidentals', () => {
    it('produces reasonable key for modulating MIDI', () => {
      // generateKeyChangeMidi has C major (first half) and G major (second half)
      const buffer = generateKeyChangeMidi();
      const result = transcribeMidi(buffer);

      // The overall key detection should produce a reasonable result
      // Both C major (fifths=0) and G major (fifths=1) are acceptable
      // since the piece modulates between them
      expect(result.inferredKey.keySignature).toBeDefined();
      const fifths = result.inferredKey.keySignature?.fifths;
      expect(fifths === 0 || fifths === 1).toBe(true);
      expect(result.inferredKey.confidence).toBeGreaterThan(0.3);

      // Log score for tracking
      console.log(`Modulating key detection: fifths=${fifths}, mode=${result.inferredKey.keySignature?.mode}, confidence=${result.inferredKey.confidence.toFixed(3)}`);
    });
  });

  describe('all 12 major keys', () => {
    it('detects at least 75% of major keys correctly', () => {
      let correctCount = 0;
      const results: Array<{ name: string; expected: number; detected: number | undefined; correct: boolean }> = [];

      for (const key of MAJOR_KEYS) {
        const buffer = generateMajorKeyMidi(key.rootMidi);
        const result = transcribeMidi(buffer);

        const detectedFifths = result.inferredKey.keySignature?.fifths;

        // For enharmonic equivalents (F#/Gb), accept either
        let correct = detectedFifths === key.expectedFifths;
        if (key.name === 'F# major' && detectedFifths === -6) correct = true;
        if (key.name === 'Gb major' && detectedFifths === 6) correct = true;

        results.push({
          name: key.name,
          expected: key.expectedFifths,
          detected: detectedFifths,
          correct,
        });

        if (correct) correctCount++;
      }

      const accuracy = correctCount / MAJOR_KEYS.length;

      // Log detailed results for tracking
      console.log(`\nKey detection accuracy: ${correctCount}/${MAJOR_KEYS.length} (${(accuracy * 100).toFixed(1)}%)`);
      for (const r of results) {
        const status = r.correct ? 'OK' : 'MISS';
        console.log(`  [${status}] ${r.name}: expected fifths=${r.expected}, detected=${r.detected}`);
      }

      // Assert at least 75% correct (9 out of 13, accounting for enharmonic pairs)
      // We have 13 entries but F#/Gb are enharmonic, so effectively 12 distinct keys
      expect(correctCount).toBeGreaterThanOrEqual(Math.ceil(MAJOR_KEYS.length * 0.75));
    });
  });

  describe('A minor detection', () => {
    it('detects A minor from natural minor scale content', () => {
      const buffer = generateMinorKeyMidi(57); // A3
      const result = transcribeMidi(buffer);

      expect(result.inferredKey.keySignature).toBeDefined();
      expect(result.inferredKey.keySignature?.fifths).toBe(0);
      expect(result.inferredKey.keySignature?.mode).toBe('minor');
      expect(result.inferredKey.confidence).toBeGreaterThan(0.3);

      console.log(`A minor detection: fifths=${result.inferredKey.keySignature?.fifths}, mode=${result.inferredKey.keySignature?.mode}, confidence=${result.inferredKey.confidence.toFixed(3)}`);
    });
  });

  describe('all 12 minor keys', () => {
    it('detects at least 50% of minor keys correctly', () => {
      let correctCount = 0;
      const results: Array<{ name: string; expected: number; detected: number | undefined; detectedMode: string | undefined; correct: boolean }> = [];

      for (const key of MINOR_KEYS) {
        const buffer = generateMinorKeyMidi(key.rootMidi);
        const result = transcribeMidi(buffer);

        const detectedFifths = result.inferredKey.keySignature?.fifths;
        const detectedMode = result.inferredKey.keySignature?.mode;

        // Must match both fifths and mode='minor'
        // Also accept relative major (same fifths, mode='major') as a partial match
        // since minor/relative-major ambiguity is a known K-S limitation
        let correct = detectedFifths === key.expectedFifths && detectedMode === 'minor';

        results.push({
          name: key.name,
          expected: key.expectedFifths,
          detected: detectedFifths,
          detectedMode,
          correct,
        });

        if (correct) correctCount++;
      }

      const accuracy = correctCount / MINOR_KEYS.length;

      console.log(`\nMinor key detection accuracy: ${correctCount}/${MINOR_KEYS.length} (${(accuracy * 100).toFixed(1)}%)`);
      for (const r of results) {
        const status = r.correct ? 'OK' : 'MISS';
        console.log(`  [${status}] ${r.name}: expected fifths=${r.expected} minor, detected fifths=${r.detected} ${r.detectedMode}`);
      }

      // Lower threshold than major keys (50%) because minor/relative-major
      // ambiguity is a known challenge for Krumhansl-Schmuckler
      expect(correctCount).toBeGreaterThanOrEqual(Math.ceil(MINOR_KEYS.length * 0.5));
    });
  });
});
