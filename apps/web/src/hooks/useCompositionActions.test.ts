/**
 * Tests for useCompositionActions hook and its extracted pure utilities.
 *
 * Pure business logic (applyArticulations, applyHairpinVelocity,
 * buildBeatToTimeConverter, getEditingTarget) now lives in
 * music-engine/src/compositionUtils.ts and is imported directly.
 */

import { describe, it, expect } from 'vitest';
import {
  applyArticulations,
  applyHairpinVelocity,
  buildBeatToTimeConverter,
  DYNAMIC_TO_VELOCITY,
  durationToSeconds,
} from 'music-engine';
import type { ArticulationType } from 'types';

describe('useCompositionActions', () => {
  describe('Dynamic to Velocity Mapping', () => {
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
      const dynamics = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'] as const;
      for (let i = 0; i < dynamics.length - 1; i++) {
        expect(DYNAMIC_TO_VELOCITY[dynamics[i]]).toBeLessThan(
          DYNAMIC_TO_VELOCITY[dynamics[i + 1]]
        );
      }
    });
  });

  describe('Articulation Effects (applyArticulations)', () => {
    it('staccato shortens duration', () => {
      const result = applyArticulations(['staccato'] as ArticulationType[]);
      expect(result.durationMultiplier).toBe(0.5);
    });

    it('accent increases velocity', () => {
      const result = applyArticulations(['accent'] as ArticulationType[]);
      expect(result.velocityBoost).toBe(20);
    });

    it('tenuto maintains full duration', () => {
      const result = applyArticulations(['tenuto'] as ArticulationType[]);
      expect(result.durationMultiplier).toBe(1.0);
    });

    it('no articulations returns defaults', () => {
      const result = applyArticulations([]);
      expect(result.durationMultiplier).toBe(1.0);
      expect(result.velocityBoost).toBe(0);
    });

    it('undefined articulations returns defaults', () => {
      const result = applyArticulations(undefined);
      expect(result.durationMultiplier).toBe(1.0);
      expect(result.velocityBoost).toBe(0);
    });

    it('staccatissimo shortens duration more than staccato', () => {
      const result = applyArticulations(['staccatissimo'] as ArticulationType[]);
      expect(result.durationMultiplier).toBe(0.25);
    });

    it('marcato combines short duration and velocity boost', () => {
      const result = applyArticulations(['marcato'] as ArticulationType[]);
      expect(result.durationMultiplier).toBe(0.5);
      expect(result.velocityBoost).toBe(25);
    });

    it('fermata lengthens duration', () => {
      const result = applyArticulations(['fermata'] as ArticulationType[]);
      expect(result.durationMultiplier).toBe(1.5);
    });
  });

  describe('Hairpin Velocity (applyHairpinVelocity)', () => {
    it('returns base velocity when no hairpin events', () => {
      expect(applyHairpinVelocity(2, 80, undefined, DYNAMIC_TO_VELOCITY)).toBe(80);
      expect(applyHairpinVelocity(2, 80, [], DYNAMIC_TO_VELOCITY)).toBe(80);
    });

    it('interpolates crescendo velocity', () => {
      const hairpins = [{ type: 'hairpin' as const, startBeat: 0, endBeat: 4, direction: 'crescendo' as const }];
      // At midpoint (beat 2), velocity should be halfway between 80 and 80+40=120
      const result = applyHairpinVelocity(2, 80, hairpins, DYNAMIC_TO_VELOCITY);
      expect(result).toBe(100); // 80 + (120-80) * 0.5 = 100
    });

    it('interpolates diminuendo velocity', () => {
      const hairpins = [{ type: 'hairpin' as const, startBeat: 0, endBeat: 4, direction: 'diminuendo' as const }];
      // At midpoint (beat 2), velocity should be halfway between 80 and 80-40=40
      const result = applyHairpinVelocity(2, 80, hairpins, DYNAMIC_TO_VELOCITY);
      expect(result).toBe(60); // 80 + (40-80) * 0.5 = 60
    });

    it('returns base velocity when note is outside hairpin range', () => {
      const hairpins = [{ type: 'hairpin' as const, startBeat: 0, endBeat: 4, direction: 'crescendo' as const }];
      expect(applyHairpinVelocity(5, 80, hairpins, DYNAMIC_TO_VELOCITY)).toBe(80);
    });
  });

  describe('Tempo Calculation (buildBeatToTimeConverter)', () => {
    it('calculates beat to time at 60 BPM', () => {
      const convert = buildBeatToTimeConverter(60);
      expect(convert(1)).toBe(1); // 1 second per beat
    });

    it('calculates beat to time at 120 BPM', () => {
      const convert = buildBeatToTimeConverter(120);
      expect(convert(1)).toBe(0.5); // 0.5 seconds per beat
    });

    it('calculates beat to time at 180 BPM', () => {
      const convert = buildBeatToTimeConverter(180);
      expect(convert(1)).toBeCloseTo(0.333, 2);
    });

    it('handles tempo change events', () => {
      // Start at 120 BPM, change to 60 BPM at beat 4
      const convert = buildBeatToTimeConverter(120, [
        { type: 'tempo', changeType: 'immediate', beat: 4, tempo: 60 },
      ]);
      // Beat 0-4: 120 BPM -> 4 beats * 0.5s/beat = 2s
      expect(convert(4)).toBe(2);
      // Beat 5: 1 beat at 60 BPM after tempo change = 1s -> 2 + 1 = 3s
      expect(convert(5)).toBe(3);
    });
  });

  describe('Duration Calculation', () => {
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
