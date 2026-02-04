import {
  mapVelocityToDynamics,
  analyzeVelocityDistribution,
} from '../dynamicsMapper';
import type { MIDINote, TranscriptionConfig } from '../types';
import { DEFAULT_CONFIG } from '../types';

/**
 * Helper to create MIDINote array from velocities.
 * Velocities are specified as 0-127 MIDI values.
 */
function createNotes(velocities: number[], times?: number[]): MIDINote[] {
  return velocities.map((vel, i) => ({
    id: `note-${i}`,
    midi: 60,
    name: 'C4',
    velocity: vel / 127, // Normalize to 0-1
    time: times?.[i] ?? i * 0.5,
    ticks: (times?.[i] ?? i * 0.5) * 480,
    duration: 0.5,
    durationTicks: 240,
    trackIndex: 0,
  }));
}

describe('mapVelocityToDynamics', () => {
  describe('fixed range mapping', () => {
    const config: TranscriptionConfig = {
      ...DEFAULT_CONFIG,
      dynamics: { ...DEFAULT_CONFIG.dynamics, usePercentiles: false },
    };

    it('maps velocity 20 to pp', () => {
      const notes = createNotes([20]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('pp');
    });

    it('maps velocity 64 to mf', () => {
      const notes = createNotes([64]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('mf');
    });

    it('maps velocity 100 to ff', () => {
      const notes = createNotes([100]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('ff');
    });

    it('maps velocity 40 to p', () => {
      const notes = createNotes([40]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('p');
    });

    it('maps velocity 55 to mp', () => {
      const notes = createNotes([55]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('mp');
    });

    it('maps velocity 85 to f', () => {
      const notes = createNotes([85]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('f');
    });

    it('maps velocity 5 to ppp', () => {
      const notes = createNotes([5]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('ppp');
    });

    it('maps velocity 120 to fff', () => {
      const notes = createNotes([120]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('fff');
    });
  });

  describe('dynamic change detection', () => {
    const config: TranscriptionConfig = {
      ...DEFAULT_CONFIG,
      dynamics: { ...DEFAULT_CONFIG.dynamics, usePercentiles: false },
    };

    it('only creates markings when dynamic changes', () => {
      // Three notes at same velocity = one marking
      const notes = createNotes([64, 64, 64]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
    });

    it('creates markings at each dynamic change', () => {
      // p -> f -> p = 3 markings
      const notes = createNotes([40, 90, 40]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(3);
      expect(result[0].dynamic).toBe('p');
      expect(result[1].dynamic).toBe('f');
      expect(result[2].dynamic).toBe('p');
    });

    it('includes beat position and noteId', () => {
      const notes = createNotes([40], [1.5]);
      const result = mapVelocityToDynamics(notes);

      expect(result[0].beat).toBe(1.5);
      expect(result[0].noteId).toBe('note-0');
    });

    it('does not create marking for same dynamic level', () => {
      // All in mf range (64-79) = one marking
      const notes = createNotes([65, 70, 75]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(1);
      expect(result[0].dynamic).toBe('mf');
    });
  });

  describe('percentile mapping', () => {
    it('uses percentile mapping for narrow velocity range', () => {
      // All velocities between 60-70 (range < 50)
      const notes = createNotes([60, 62, 64, 66, 68, 70]);
      const result = mapVelocityToDynamics(notes, 480, DEFAULT_CONFIG);

      // Should spread across dynamic range based on percentiles
      // Lowest should be softer, highest should be louder
      const dynamics = result.map((r) => r.dynamic);
      expect(
        dynamics.includes('ppp') ||
          dynamics.includes('pp') ||
          dynamics.includes('p')
      ).toBe(true);
    });

    it('maps extremes correctly with percentiles', () => {
      // Narrow range: 60-70 with more notes for better percentile distribution
      // Need enough notes to get proper percentile spread
      const notes = createNotes([60, 62, 64, 66, 68, 70, 72, 74, 76, 78]);
      const result = mapVelocityToDynamics(notes, 480, DEFAULT_CONFIG);

      // First note (10th percentile) should be soft
      expect(['ppp', 'pp', 'p'].includes(result[0].dynamic)).toBe(true);
      // Should have some loud dynamics for higher velocity notes
      const dynamics = result.map((r) => r.dynamic);
      expect(
        dynamics.includes('f') || dynamics.includes('ff') || dynamics.includes('fff')
      ).toBe(true);
    });

    it('does not use percentiles for wide velocity range', () => {
      // Range > 50, so should use fixed ranges
      const config: TranscriptionConfig = {
        ...DEFAULT_CONFIG,
        dynamics: { ...DEFAULT_CONFIG.dynamics, usePercentiles: true },
      };
      const notes = createNotes([20, 100]); // Range = 80
      const result = mapVelocityToDynamics(notes, 480, config);

      // Should use fixed ranges: 20 -> pp, 100 -> ff
      expect(result[0].dynamic).toBe('pp');
      expect(result[1].dynamic).toBe('ff');
    });
  });

  describe('edge cases', () => {
    it('returns empty array for empty notes', () => {
      const result = mapVelocityToDynamics([]);
      expect(result).toHaveLength(0);
    });

    it('handles single note', () => {
      const notes = createNotes([64]);
      const result = mapVelocityToDynamics(notes);

      expect(result).toHaveLength(1);
    });

    it('sorts notes by time before processing', () => {
      const notes = createNotes([40, 90], [1.0, 0.5]); // Out of order
      const result = mapVelocityToDynamics(notes, 480, {
        ...DEFAULT_CONFIG,
        dynamics: { ...DEFAULT_CONFIG.dynamics, usePercentiles: false },
      });

      // First marking should be for the earlier note (time 0.5, velocity 90)
      expect(result[0].beat).toBe(0.5);
    });

    it('handles velocity at boundary between ranges', () => {
      const config: TranscriptionConfig = {
        ...DEFAULT_CONFIG,
        dynamics: { ...DEFAULT_CONFIG.dynamics, usePercentiles: false },
      };
      // Test boundary: mp ends at 63, mf starts at 64
      // Space notes 4+ beats apart to trigger dynamics marking (sparse dynamics requires 4 beats between markings)
      const notes = createNotes([63, 64], [0, 4]);
      const result = mapVelocityToDynamics(notes, 480, config);

      expect(result).toHaveLength(2);
      expect(result[0].dynamic).toBe('mp');
      expect(result[1].dynamic).toBe('mf');
    });
  });
});

describe('analyzeVelocityDistribution', () => {
  it('calculates min, max, mean, range', () => {
    const notes = createNotes([40, 60, 80]);
    const stats = analyzeVelocityDistribution(notes);

    expect(stats.min).toBe(40);
    expect(stats.max).toBe(80);
    expect(stats.mean).toBe(60);
    expect(stats.range).toBe(40);
  });

  it('suggests percentiles for narrow range', () => {
    const notes = createNotes([60, 65, 70]); // Range = 10
    const stats = analyzeVelocityDistribution(notes);

    expect(stats.suggestPercentiles).toBe(true);
  });

  it('does not suggest percentiles for wide range', () => {
    const notes = createNotes([20, 60, 100]); // Range = 80
    const stats = analyzeVelocityDistribution(notes);

    expect(stats.suggestPercentiles).toBe(false);
  });

  it('handles empty notes', () => {
    const stats = analyzeVelocityDistribution([]);

    expect(stats.min).toBe(0);
    expect(stats.max).toBe(0);
    expect(stats.range).toBe(0);
  });

  it('handles single note', () => {
    const notes = createNotes([64]);
    const stats = analyzeVelocityDistribution(notes);

    expect(stats.min).toBe(64);
    expect(stats.max).toBe(64);
    expect(stats.mean).toBe(64);
    expect(stats.range).toBe(0);
    expect(stats.suggestPercentiles).toBe(true); // Range 0 < 50
  });

  it('rounds mean correctly', () => {
    const notes = createNotes([60, 61, 62]); // Mean = 61
    const stats = analyzeVelocityDistribution(notes);

    expect(stats.mean).toBe(61);
  });
});
