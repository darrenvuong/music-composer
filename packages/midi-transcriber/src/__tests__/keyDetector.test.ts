/**
 * TDD tests for key detection using Krumhansl-Schmuckler algorithm
 */
import { detectKeyFromNotes, type InferredKey } from '../keyDetector';
import type { MIDINote } from '../types';

// Helper to create notes for a scale
function createScaleNotes(midiNumbers: number[], durationTicks = 480): MIDINote[] {
  return midiNumbers.map((midi, i) => ({
    midi,
    name: '', // Not used in detection
    velocity: 100,
    ticks: i * 480,
    durationTicks,
  }));
}

describe('detectKeyFromNotes', () => {
  describe('major key detection', () => {
    it('detects C major from C major scale notes', () => {
      // C major scale: C D E F G A B (MIDI: 60 62 64 65 67 69 71)
      const notes = createScaleNotes([60, 62, 64, 65, 67, 69, 71]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 0, mode: 'major' });
      expect(result.confidence).toBeGreaterThan(0.7);
      expect(result.method).toBe('pitch-histogram');
    });

    it('detects G major from G major scale notes', () => {
      // G major scale: G A B C D E F# (MIDI: 67 69 71 72 74 76 78)
      const notes = createScaleNotes([67, 69, 71, 72, 74, 76, 78]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 1, mode: 'major' });
      expect(result.confidence).toBeGreaterThan(0.6);
    });

    it('detects F major from F major scale notes', () => {
      // F major scale: F G A Bb C D E (MIDI: 65 67 69 70 72 74 76)
      const notes = createScaleNotes([65, 67, 69, 70, 72, 74, 76]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: -1, mode: 'major' });
      expect(result.confidence).toBeGreaterThan(0.6);
    });

    it('detects D major from D major scale notes', () => {
      // D major scale: D E F# G A B C# (MIDI: 62 64 66 67 69 71 73)
      const notes = createScaleNotes([62, 64, 66, 67, 69, 71, 73]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 2, mode: 'major' });
      expect(result.confidence).toBeGreaterThan(0.6);
    });

    it('detects Bb major from Bb major scale notes', () => {
      // Bb major scale: Bb C D Eb F G A (MIDI: 70 72 74 75 77 79 81)
      const notes = createScaleNotes([70, 72, 74, 75, 77, 79, 81]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: -2, mode: 'major' });
      expect(result.confidence).toBeGreaterThan(0.6);
    });
  });

  describe('minor key detection', () => {
    it('detects A minor from A minor scale notes', () => {
      // A natural minor: A B C D E F G (MIDI: 69 71 72 74 76 77 79)
      const notes = createScaleNotes([69, 71, 72, 74, 76, 77, 79]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 0, mode: 'minor' });
      expect(result.confidence).toBeGreaterThan(0.6);
    });

    it('detects E minor from E minor scale notes', () => {
      // E natural minor: E F# G A B C D (MIDI: 64 66 67 69 71 72 74)
      const notes = createScaleNotes([64, 66, 67, 69, 71, 72, 74]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 1, mode: 'minor' });
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('detects D minor from D minor scale notes', () => {
      // D natural minor: D E F G A Bb C (MIDI: 62 64 65 67 69 70 72)
      const notes = createScaleNotes([62, 64, 65, 67, 69, 70, 72]);
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: -1, mode: 'minor' });
      expect(result.confidence).toBeGreaterThan(0.5);
    });
  });

  describe('edge cases', () => {
    it('returns undefined key with 0 confidence for empty notes', () => {
      const result = detectKeyFromNotes([]);

      expect(result.keySignature).toBeUndefined();
      expect(result.confidence).toBe(0);
    });

    it('returns low confidence for single note', () => {
      const notes = createScaleNotes([60]);
      const result = detectKeyFromNotes(notes);

      expect(result.confidence).toBeLessThan(0.5);
    });

    it('returns low confidence for chromatic passage', () => {
      // All 12 pitch classes equally represented
      const notes = createScaleNotes([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71]);
      const result = detectKeyFromNotes(notes);

      expect(result.confidence).toBeLessThan(0.5);
    });
  });

  describe('duration weighting', () => {
    it('weights longer notes more heavily', () => {
      // Short C notes, long G notes - should favor G major or at least not C major
      const notes: MIDINote[] = [
        ...createScaleNotes([60, 60, 60], 120), // Short C notes
        ...createScaleNotes([67, 67], 960), // Long G notes
      ];
      const result = detectKeyFromNotes(notes);

      // G should have more influence, shifting toward G major or a related key
      expect(result.keySignature?.fifths).toBeGreaterThanOrEqual(0);
    });

    it('favors key of longer held tonic', () => {
      // F major scale with a very long held F
      const notes: MIDINote[] = [
        { midi: 65, name: 'F4', velocity: 100, ticks: 0, durationTicks: 1920 }, // Long F
        ...createScaleNotes([67, 69, 70, 72, 74, 76], 240), // Rest of F major scale
      ];
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: -1, mode: 'major' });
    });
  });

  describe('pitch distribution', () => {
    it('includes pitch distribution in result', () => {
      const notes = createScaleNotes([60, 62, 64]);
      const result = detectKeyFromNotes(notes);

      expect(result.pitchDistribution).toBeDefined();
      expect(Object.keys(result.pitchDistribution!)).toHaveLength(12);
    });

    it('normalizes pitch distribution to sum to 1', () => {
      const notes = createScaleNotes([60, 62, 64, 65, 67, 69, 71]);
      const result = detectKeyFromNotes(notes);

      const sum = Object.values(result.pitchDistribution!).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1.0, 5);
    });
  });
});
