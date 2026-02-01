/**
 * Tests for tie detector
 */

import { detectTies, couldBeTied, analyzeTieCandidates } from '../tieDetector';
import type { MIDINote, TranscriptionConfig } from '../types';
import { DEFAULT_CONFIG } from '../types';

function createNote(
  id: string,
  midi: number,
  startTicks: number,
  durationTicks: number
): MIDINote {
  return {
    id,
    midi,
    name: `Note${midi}`,
    velocity: 0.8,
    time: startTicks / 480,
    ticks: startTicks,
    duration: durationTicks / 480,
    durationTicks,
    trackIndex: 0,
  };
}

describe('detectTies', () => {
  const config: TranscriptionConfig = {
    ...DEFAULT_CONFIG,
    tieDetection: { maxGapTicks: 10, requireSamePitch: true },
  };

  describe('basic tie detection', () => {
    it('detects tie between consecutive same-pitch notes with no gap', () => {
      const notes = [
        createNote('a', 60, 0, 480), // C4 from tick 0-480
        createNote('b', 60, 480, 480), // C4 from tick 480-960 (perfect continuation)
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(1);
      expect(ties[0].startNoteId).toBe('a');
      expect(ties[0].endNoteId).toBe('b');
      expect(ties[0].confidence).toBe(1.0);
      expect(ties[0].gapTicks).toBe(0);
    });

    it('detects tie with small gap (within tolerance)', () => {
      const notes = [
        createNote('a', 60, 0, 480),
        createNote('b', 60, 485, 480), // 5 tick gap
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(1);
      expect(ties[0].gapTicks).toBe(5);
      expect(ties[0].confidence).toBeLessThan(1.0);
      expect(ties[0].confidence).toBeGreaterThan(0.7);
    });

    it('does not detect tie when gap exceeds tolerance', () => {
      const notes = [
        createNote('a', 60, 0, 480),
        createNote('b', 60, 500, 480), // 20 tick gap (> maxGapTicks)
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(0);
    });
  });

  describe('pitch requirement', () => {
    it('does not tie different pitches', () => {
      const notes = [
        createNote('a', 60, 0, 480), // C4
        createNote('b', 62, 480, 480), // D4 (different pitch)
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(0);
    });

    it('ties same pitch in different octaves are not detected', () => {
      const notes = [
        createNote('a', 60, 0, 480), // C4
        createNote('b', 72, 480, 480), // C5 (same note name, different octave)
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(0);
    });
  });

  describe('overlapping notes', () => {
    it('does not tie overlapping notes', () => {
      const notes = [
        createNote('a', 60, 0, 600), // C4 from 0-600
        createNote('b', 60, 400, 480), // C4 from 400-880 (overlaps)
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(0);
    });
  });

  describe('multiple potential ties', () => {
    it('only ties each note once', () => {
      // Three consecutive notes
      const notes = [
        createNote('a', 60, 0, 480),
        createNote('b', 60, 480, 480),
        createNote('c', 60, 960, 480),
      ];

      const ties = detectTies(notes, config);

      // Should find a->b and b->c
      expect(ties).toHaveLength(2);
      expect(ties[0].startNoteId).toBe('a');
      expect(ties[0].endNoteId).toBe('b');
      expect(ties[1].startNoteId).toBe('b');
      expect(ties[1].endNoteId).toBe('c');
    });

    it('handles multiple voices (different pitches)', () => {
      const notes = [
        createNote('a', 60, 0, 480),
        createNote('b', 64, 0, 480), // Different pitch, same time
        createNote('c', 60, 480, 480), // Continues a
        createNote('d', 64, 480, 480), // Continues b
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(2);
      // a ties to c, b ties to d
      const tieIds = ties.map((t) => `${t.startNoteId}->${t.endNoteId}`);
      expect(tieIds).toContain('a->c');
      expect(tieIds).toContain('b->d');
    });
  });

  describe('edge cases', () => {
    it('returns empty array for empty notes', () => {
      const ties = detectTies([]);
      expect(ties).toHaveLength(0);
    });

    it('returns empty array for single note', () => {
      const ties = detectTies([createNote('a', 60, 0, 480)]);
      expect(ties).toHaveLength(0);
    });

    it('handles unsorted notes', () => {
      const notes = [
        createNote('b', 60, 480, 480), // Later note first
        createNote('a', 60, 0, 480), // Earlier note second
      ];

      const ties = detectTies(notes, config);

      expect(ties).toHaveLength(1);
      expect(ties[0].startNoteId).toBe('a');
      expect(ties[0].endNoteId).toBe('b');
    });
  });
});

describe('couldBeTied', () => {
  it('returns true for valid tie pair', () => {
    const a = createNote('a', 60, 0, 480);
    const b = createNote('b', 60, 480, 480);

    expect(couldBeTied(a, b)).toBe(true);
  });

  it('returns false for different pitches', () => {
    const a = createNote('a', 60, 0, 480);
    const b = createNote('b', 62, 480, 480);

    expect(couldBeTied(a, b)).toBe(false);
  });

  it('returns false for gap exceeding tolerance', () => {
    const a = createNote('a', 60, 0, 480);
    const b = createNote('b', 60, 500, 480);

    expect(couldBeTied(a, b, 10)).toBe(false);
  });
});

describe('analyzeTieCandidates', () => {
  it('provides statistics about tie detection', () => {
    const notes = [
      createNote('a', 60, 0, 480),
      createNote('b', 60, 480, 480),
      createNote('c', 64, 0, 960), // Different pitch
    ];

    const stats = analyzeTieCandidates(notes, {
      ...DEFAULT_CONFIG,
      tieDetection: { maxGapTicks: 10, requireSamePitch: true },
    });

    expect(stats.totalPairs).toBe(3); // a-b, a-c, b-c
    expect(stats.samePitchPairs).toBe(1); // a-b
    expect(stats.detectedTies).toBe(1); // a->b
  });
});
