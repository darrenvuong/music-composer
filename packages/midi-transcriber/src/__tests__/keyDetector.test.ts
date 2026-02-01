/**
 * TDD tests for key detection using Krumhansl-Schmuckler algorithm
 */
import { detectKeyFromNotes, type InferredKey } from '../keyDetector';
import type { MIDINote } from '../types';

// Helper to create notes for a scale
function createScaleNotes(midiNumbers: number[], durationTicks = 480): MIDINote[] {
  return midiNumbers.map((midi, i) => ({
    id: `note-${i}`,
    midi,
    name: '', // Not used in detection
    time: i * 0.5,
    ticks: i * 480,
    duration: durationTicks / 480 * 0.5,
    durationTicks,
    velocity: 0.8,
    trackIndex: 0,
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
    it('detects A minor from A minor scale with tonic emphasis', () => {
      // A natural minor with emphasis on tonic A (longer duration)
      // In real music, the tonic is typically held longer or repeated more
      const notes: MIDINote[] = [
        { id: 'n1', midi: 69, name: 'A4', time: 0, duration: 1, ticks: 0, durationTicks: 960, velocity: 0.8, trackIndex: 0 }, // Long A (tonic)
        { id: 'n2', midi: 71, name: 'B4', time: 1, duration: 0.25, ticks: 960, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // B
        { id: 'n3', midi: 72, name: 'C5', time: 1.25, duration: 0.25, ticks: 1200, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // C (minor 3rd)
        { id: 'n4', midi: 74, name: 'D5', time: 1.5, duration: 0.25, ticks: 1440, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // D
        { id: 'n5', midi: 76, name: 'E5', time: 1.75, duration: 0.5, ticks: 1680, durationTicks: 480, velocity: 0.8, trackIndex: 0 }, // E (5th, also emphasized)
        { id: 'n6', midi: 77, name: 'F5', time: 2.25, duration: 0.25, ticks: 2160, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // F
        { id: 'n7', midi: 79, name: 'G5', time: 2.5, duration: 0.25, ticks: 2400, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // G
      ];
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 0, mode: 'minor' });
      expect(result.confidence).toBeGreaterThan(0.6);
    });

    it('detects E minor from E minor scale with tonic emphasis', () => {
      // E natural minor with emphasis on tonic E
      const notes: MIDINote[] = [
        { id: 'n1', midi: 64, name: 'E4', time: 0, duration: 1, ticks: 0, durationTicks: 960, velocity: 0.8, trackIndex: 0 }, // Long E (tonic)
        { id: 'n2', midi: 66, name: 'F#4', time: 1, duration: 0.25, ticks: 960, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
        { id: 'n3', midi: 67, name: 'G4', time: 1.25, duration: 0.25, ticks: 1200, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // minor 3rd
        { id: 'n4', midi: 69, name: 'A4', time: 1.5, duration: 0.25, ticks: 1440, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
        { id: 'n5', midi: 71, name: 'B4', time: 1.75, duration: 0.5, ticks: 1680, durationTicks: 480, velocity: 0.8, trackIndex: 0 }, // 5th emphasized
        { id: 'n6', midi: 72, name: 'C5', time: 2.25, duration: 0.25, ticks: 2160, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
        { id: 'n7', midi: 74, name: 'D5', time: 2.5, duration: 0.25, ticks: 2400, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
      ];
      const result = detectKeyFromNotes(notes);

      expect(result.keySignature).toEqual({ fifths: 1, mode: 'minor' });
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('detects D minor from D minor scale with tonic emphasis', () => {
      // D natural minor with emphasis on tonic D
      const notes: MIDINote[] = [
        { id: 'n1', midi: 62, name: 'D4', time: 0, duration: 1, ticks: 0, durationTicks: 960, velocity: 0.8, trackIndex: 0 }, // Long D (tonic)
        { id: 'n2', midi: 64, name: 'E4', time: 1, duration: 0.25, ticks: 960, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
        { id: 'n3', midi: 65, name: 'F4', time: 1.25, duration: 0.25, ticks: 1200, durationTicks: 240, velocity: 0.8, trackIndex: 0 }, // minor 3rd
        { id: 'n4', midi: 67, name: 'G4', time: 1.5, duration: 0.25, ticks: 1440, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
        { id: 'n5', midi: 69, name: 'A4', time: 1.75, duration: 0.5, ticks: 1680, durationTicks: 480, velocity: 0.8, trackIndex: 0 }, // 5th emphasized
        { id: 'n6', midi: 70, name: 'Bb4', time: 2.25, duration: 0.25, ticks: 2160, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
        { id: 'n7', midi: 72, name: 'C5', time: 2.5, duration: 0.25, ticks: 2400, durationTicks: 240, velocity: 0.8, trackIndex: 0 },
      ];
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

    it('returns moderate confidence for single note', () => {
      // A single note can still correlate with key profiles but is less reliable
      // than multi-note passages because it can't distinguish between keys
      // that share that pitch class (e.g., C could be tonic, 3rd, or 5th)
      const notes = createScaleNotes([60]);
      const result = detectKeyFromNotes(notes);

      // Should have some confidence but not high confidence
      expect(result.confidence).toBeLessThan(0.7);
      expect(result.confidence).toBeGreaterThan(0.3);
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
        { id: 'n0', midi: 65, name: 'F4', time: 0, duration: 2, ticks: 0, durationTicks: 1920, velocity: 0.8, trackIndex: 0 }, // Long F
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
