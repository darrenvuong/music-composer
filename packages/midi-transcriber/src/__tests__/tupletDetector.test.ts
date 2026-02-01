import {
  detectTuplets,
  couldBeTriplet,
  analyzeTupletCandidates,
} from '../tupletDetector';
import type { MIDINote, TranscriptionConfig } from '../types';
import { DEFAULT_CONFIG } from '../types';

const PPQ = 480; // Standard MIDI resolution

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
    time: startTicks / PPQ,
    ticks: startTicks,
    duration: durationTicks / PPQ,
    durationTicks,
    trackIndex: 0,
  };
}

describe('detectTuplets', () => {
  const config: TranscriptionConfig = {
    ...DEFAULT_CONFIG,
    tupletDetection: { quantizationGrid: 8, toleranceTicks: 15 },
  };

  describe('triplet detection (3:2)', () => {
    it('detects perfect 8th note triplet', () => {
      // 8th note triplet: 3 notes in the space of 2 8th notes = 1 quarter = 480 ticks
      // Each note is 480/3 = 160 ticks
      const notes = [
        createNote('a', 60, 0, 160),
        createNote('b', 62, 160, 160),
        createNote('c', 64, 320, 160),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(1);
      expect(tuplets[0].ratio).toEqual({ actual: 3, normal: 2 });
      expect(tuplets[0].noteIds).toEqual(['a', 'b', 'c']);
      expect(tuplets[0].confidence).toBeGreaterThan(0.8);
    });

    it('detects triplet with slight timing imprecision', () => {
      // Slightly off from perfect 160 tick spacing
      const notes = [
        createNote('a', 60, 0, 165),
        createNote('b', 62, 162, 158),
        createNote('c', 64, 325, 155),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(1);
      expect(tuplets[0].ratio).toEqual({ actual: 3, normal: 2 });
      expect(tuplets[0].confidence).toBeGreaterThan(0.5);
      expect(tuplets[0].confidence).toBeLessThan(1.0);
    });

    it('does not detect triplet when timing is too far off', () => {
      // Way off from triplet timing
      const notes = [
        createNote('a', 60, 0, 200),
        createNote('b', 62, 200, 200),
        createNote('c', 64, 400, 200),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      // These notes span 600 ticks, not 480 - too far off
      expect(tuplets).toHaveLength(0);
    });
  });

  describe('quintuplet detection (5:4)', () => {
    it('detects perfect quintuplet', () => {
      // 5 notes in space of 4 8th notes = 2 quarters = 960 ticks
      // Each note is 960/5 = 192 ticks
      const notes = [
        createNote('a', 60, 0, 192),
        createNote('b', 62, 192, 192),
        createNote('c', 64, 384, 192),
        createNote('d', 65, 576, 192),
        createNote('e', 67, 768, 192),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(1);
      expect(tuplets[0].ratio).toEqual({ actual: 5, normal: 4 });
      expect(tuplets[0].noteIds).toHaveLength(5);
    });
  });

  describe('multiple tuplets', () => {
    it('detects consecutive triplets', () => {
      // Two consecutive 8th note triplets
      const notes = [
        // First triplet: 0-480
        createNote('a1', 60, 0, 160),
        createNote('b1', 62, 160, 160),
        createNote('c1', 64, 320, 160),
        // Second triplet: 480-960
        createNote('a2', 65, 480, 160),
        createNote('b2', 67, 640, 160),
        createNote('c2', 69, 800, 160),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(2);
      expect(tuplets[0].noteIds).toEqual(['a1', 'b1', 'c1']);
      expect(tuplets[1].noteIds).toEqual(['a2', 'b2', 'c2']);
    });

    it('does not reuse notes across tuplets', () => {
      // 4 notes where first 3 could be triplet
      const notes = [
        createNote('a', 60, 0, 160),
        createNote('b', 62, 160, 160),
        createNote('c', 64, 320, 160),
        createNote('d', 65, 480, 240), // Regular note after triplet
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(1);
      expect(tuplets[0].noteIds).toEqual(['a', 'b', 'c']);
      // d is not part of any tuplet
    });
  });

  describe('non-tuplet patterns', () => {
    it('does not detect regular 8th notes as triplets', () => {
      // Regular 8th notes: each 240 ticks
      const notes = [
        createNote('a', 60, 0, 240),
        createNote('b', 62, 240, 240),
        createNote('c', 64, 480, 240),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      // These are regular 8ths spanning 720 ticks, not 480
      expect(tuplets).toHaveLength(0);
    });

    it('does not detect regular quarter notes', () => {
      const notes = [
        createNote('a', 60, 0, 480),
        createNote('b', 62, 480, 480),
        createNote('c', 64, 960, 480),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(0);
    });
  });

  describe('edge cases', () => {
    it('returns empty array for empty notes', () => {
      const tuplets = detectTuplets([], PPQ, config);
      expect(tuplets).toHaveLength(0);
    });

    it('returns empty array for single note', () => {
      const tuplets = detectTuplets(
        [createNote('a', 60, 0, 160)],
        PPQ,
        config
      );
      expect(tuplets).toHaveLength(0);
    });

    it('returns empty array for two notes', () => {
      const notes = [
        createNote('a', 60, 0, 160),
        createNote('b', 62, 160, 160),
      ];
      const tuplets = detectTuplets(notes, PPQ, config);
      expect(tuplets).toHaveLength(0);
    });

    it('handles unsorted notes', () => {
      const notes = [
        createNote('c', 64, 320, 160), // Out of order
        createNote('a', 60, 0, 160),
        createNote('b', 62, 160, 160),
      ];

      const tuplets = detectTuplets(notes, PPQ, config);

      expect(tuplets).toHaveLength(1);
      expect(tuplets[0].noteIds).toEqual(['a', 'b', 'c']);
    });
  });
});

describe('couldBeTriplet', () => {
  it('returns true for valid triplet', () => {
    const notes = [
      createNote('a', 60, 0, 160),
      createNote('b', 62, 160, 160),
      createNote('c', 64, 320, 160),
    ];

    expect(couldBeTriplet(notes, PPQ)).toBe(true);
  });

  it('returns false for wrong number of notes', () => {
    const notes = [
      createNote('a', 60, 0, 160),
      createNote('b', 62, 160, 160),
    ];

    expect(couldBeTriplet(notes, PPQ)).toBe(false);
  });

  it('returns false for non-triplet timing', () => {
    const notes = [
      createNote('a', 60, 0, 240),
      createNote('b', 62, 240, 240),
      createNote('c', 64, 480, 240),
    ];

    expect(couldBeTriplet(notes, PPQ)).toBe(false);
  });
});

describe('analyzeTupletCandidates', () => {
  it('provides statistics about tuplet detection', () => {
    const notes = [
      createNote('a', 60, 0, 160),
      createNote('b', 62, 160, 160),
      createNote('c', 64, 320, 160),
      createNote('d', 65, 480, 240), // Non-tuplet
    ];

    const stats = analyzeTupletCandidates(notes, PPQ, {
      ...DEFAULT_CONFIG,
      tupletDetection: { quantizationGrid: 8, toleranceTicks: 15 },
    });

    expect(stats.totalNotes).toBe(4);
    expect(stats.detectedTuplets).toBe(1);
    expect(stats.tupletsByRatio['3:2']).toBe(1);
  });
});
