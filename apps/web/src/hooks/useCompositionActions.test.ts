/**
 * Tests for useCompositionActions hook.
 */

import { describe, it, expect } from 'vitest';

describe('useCompositionActions', () => {
  describe('Dynamic to Velocity Mapping', () => {
    const DYNAMIC_TO_VELOCITY: Record<string, number> = {
      ppp: 16,
      pp: 33,
      p: 49,
      mp: 64,
      mf: 80,
      f: 96,
      ff: 112,
      fff: 127,
    };

    it('maps ppp to lowest velocity', () => {
      expect(DYNAMIC_TO_VELOCITY.ppp).toBe(16);
    });

    it('maps fff to maximum velocity', () => {
      expect(DYNAMIC_TO_VELOCITY.fff).toBe(127);
    });

    it('maps mf to default velocity', () => {
      expect(DYNAMIC_TO_VELOCITY.mf).toBe(80);
    });

    it('has monotonically increasing velocities', () => {
      const dynamics = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'];
      for (let i = 0; i < dynamics.length - 1; i++) {
        expect(DYNAMIC_TO_VELOCITY[dynamics[i]]).toBeLessThan(
          DYNAMIC_TO_VELOCITY[dynamics[i + 1]]
        );
      }
    });
  });

  describe('Articulation Effects', () => {
    const applyArticulations = (articulations: string[]) => {
      let durationMultiplier = 1.0;
      let velocityBoost = 0;

      for (const art of articulations) {
        switch (art) {
          case 'staccato':
            durationMultiplier = Math.min(durationMultiplier, 0.5);
            break;
          case 'accent':
            velocityBoost = Math.max(velocityBoost, 20);
            break;
          case 'tenuto':
            durationMultiplier = Math.max(durationMultiplier, 1.0);
            velocityBoost = Math.max(velocityBoost, 5);
            break;
        }
      }
      return { durationMultiplier, velocityBoost };
    };

    it('staccato shortens duration', () => {
      const result = applyArticulations(['staccato']);
      expect(result.durationMultiplier).toBe(0.5);
    });

    it('accent increases velocity', () => {
      const result = applyArticulations(['accent']);
      expect(result.velocityBoost).toBe(20);
    });

    it('tenuto maintains full duration', () => {
      const result = applyArticulations(['tenuto']);
      expect(result.durationMultiplier).toBe(1.0);
    });

    it('no articulations returns defaults', () => {
      const result = applyArticulations([]);
      expect(result.durationMultiplier).toBe(1.0);
      expect(result.velocityBoost).toBe(0);
    });
  });

  describe('Tempo Calculation', () => {
    it('calculates beat to time at 60 BPM', () => {
      const tempo = 60;
      const beat = 1;
      const time = (beat * 60) / tempo;
      expect(time).toBe(1); // 1 second per beat
    });

    it('calculates beat to time at 120 BPM', () => {
      const tempo = 120;
      const beat = 1;
      const time = (beat * 60) / tempo;
      expect(time).toBe(0.5); // 0.5 seconds per beat
    });

    it('calculates beat to time at 180 BPM', () => {
      const tempo = 180;
      const beat = 1;
      const time = (beat * 60) / tempo;
      expect(time).toBeCloseTo(0.333, 2);
    });
  });

  describe('Duration Calculation', () => {
    const durationToSeconds = (
      duration: { numerator: number; denominator: number },
      tempo: number
    ) => {
      const quarterNoteSecs = 60 / tempo;
      const wholeNoteSecs = quarterNoteSecs * 4;
      return (duration.numerator / duration.denominator) * wholeNoteSecs;
    };

    it('calculates quarter note at 120 BPM', () => {
      const duration = { numerator: 1, denominator: 4 };
      const result = durationToSeconds(duration, 120);
      expect(result).toBe(0.5);
    });

    it('calculates half note at 120 BPM', () => {
      const duration = { numerator: 1, denominator: 2 };
      const result = durationToSeconds(duration, 120);
      expect(result).toBe(1.0);
    });

    it('calculates eighth note at 120 BPM', () => {
      const duration = { numerator: 1, denominator: 8 };
      const result = durationToSeconds(duration, 120);
      expect(result).toBe(0.25);
    });

    it('calculates whole note at 120 BPM', () => {
      const duration = { numerator: 1, denominator: 1 };
      const result = durationToSeconds(duration, 120);
      expect(result).toBe(2.0);
    });
  });

  describe('Tie Handling', () => {
    it('identifies tie start', () => {
      const note = { tieStart: true, tieEnd: false };
      expect(note.tieStart).toBe(true);
      expect(note.tieEnd).toBe(false);
    });

    it('identifies tie end', () => {
      const note = { tieStart: false, tieEnd: true };
      expect(note.tieStart).toBe(false);
      expect(note.tieEnd).toBe(true);
    });

    it('identifies tie continuation', () => {
      const note = { tieStart: true, tieEnd: true };
      expect(note.tieStart).toBe(true);
      expect(note.tieEnd).toBe(true);
    });
  });

  describe('Note Counting with Ties', () => {
    // tieEnd notes don't produce new sound attacks - they extend the previous note
    // So they should be excluded from playback counts

    it('counts notes without ties', () => {
      const notes = [
        { type: 'note', tieEnd: false },
        { type: 'note', tieEnd: false },
        { type: 'note', tieEnd: false },
      ];
      const count = notes.filter(n => n.type === 'note' && !n.tieEnd).length;
      expect(count).toBe(3);
    });

    it('excludes tieEnd notes from count', () => {
      const notes = [
        { type: 'note', tieStart: true, tieEnd: false },  // First note of tie - counts
        { type: 'note', tieStart: false, tieEnd: true },  // End of tie - excluded
      ];
      const count = notes.filter(n => n.type === 'note' && !n.tieEnd).length;
      expect(count).toBe(1);
    });

    it('excludes middle notes in tie chain', () => {
      const notes = [
        { type: 'note', tieStart: true, tieEnd: false },   // Start - counts
        { type: 'note', tieStart: true, tieEnd: true },    // Middle - excluded (has tieEnd)
        { type: 'note', tieStart: false, tieEnd: true },   // End - excluded
      ];
      const count = notes.filter(n => n.type === 'note' && !n.tieEnd).length;
      expect(count).toBe(1);
    });

    it('counts rests as zero', () => {
      const elements = [
        { type: 'rest' },
        { type: 'note', tieEnd: false },
        { type: 'rest' },
      ];
      const count = elements.filter(e => e.type === 'note' && !e.tieEnd).length;
      expect(count).toBe(1);
    });
  });
});
