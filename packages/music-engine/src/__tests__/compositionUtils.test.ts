/**
 * Pure-function tests for compositionUtils.
 *
 * Moved here from apps/web/src/hooks/useCompositionActions.test.ts —
 * the hook lives in apps/web but the utilities under test live in
 * music-engine, so the tests belong with the implementation.
 */
import {
  applyArticulations,
  applyHairpinVelocity,
  buildBeatToTimeConverter,
  isTieEndNote,
  getEditingTarget,
  getVoiceFromTrack,
  durationToSeconds,
  DYNAMIC_TO_VELOCITY,
  createComposition,
  createTrack,
  createStave,
  createVoice,
} from '..';
import type {
  ArticulationType,
  HairpinEvent,
} from 'types';

describe('compositionUtils', () => {
  describe('DYNAMIC_TO_VELOCITY', () => {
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

  describe('applyArticulations', () => {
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

  describe('applyHairpinVelocity', () => {
    it('returns base velocity when no hairpin events', () => {
      expect(applyHairpinVelocity(2, 80, undefined, DYNAMIC_TO_VELOCITY)).toBe(80);
      expect(applyHairpinVelocity(2, 80, [], DYNAMIC_TO_VELOCITY)).toBe(80);
    });

    it('interpolates crescendo velocity', () => {
      const hairpins: HairpinEvent[] = [
        { type: 'hairpin', startBeat: 0, endBeat: 4, direction: 'crescendo' },
      ];
      // At midpoint (beat 2), velocity should be halfway between 80 and 80+40=120
      const result = applyHairpinVelocity(2, 80, hairpins, DYNAMIC_TO_VELOCITY);
      expect(result).toBe(100);
    });

    it('interpolates diminuendo velocity', () => {
      const hairpins: HairpinEvent[] = [
        { type: 'hairpin', startBeat: 0, endBeat: 4, direction: 'diminuendo' },
      ];
      const result = applyHairpinVelocity(2, 80, hairpins, DYNAMIC_TO_VELOCITY);
      expect(result).toBe(60);
    });

    it('returns base velocity when note is outside hairpin range', () => {
      const hairpins: HairpinEvent[] = [
        { type: 'hairpin', startBeat: 0, endBeat: 4, direction: 'crescendo' },
      ];
      expect(applyHairpinVelocity(5, 80, hairpins, DYNAMIC_TO_VELOCITY)).toBe(80);
    });
  });

  describe('buildBeatToTimeConverter', () => {
    it('calculates beat to time at 60 BPM', () => {
      const convert = buildBeatToTimeConverter(60);
      expect(convert(1)).toBe(1);
    });

    it('calculates beat to time at 120 BPM', () => {
      const convert = buildBeatToTimeConverter(120);
      expect(convert(1)).toBe(0.5);
    });

    it('calculates beat to time at 180 BPM', () => {
      const convert = buildBeatToTimeConverter(180);
      expect(convert(1)).toBeCloseTo(0.333, 2);
    });

    it('handles tempo change events', () => {
      const convert = buildBeatToTimeConverter(120, [
        { type: 'tempo', changeType: 'immediate', beat: 4, tempo: 60 },
      ]);
      expect(convert(4)).toBe(2);
      expect(convert(5)).toBe(3);
    });
  });

  describe('durationToSeconds', () => {
    it('calculates quarter note at 120 BPM', () => {
      expect(durationToSeconds({ numerator: 1, denominator: 4 }, 120)).toBe(0.5);
    });

    it('calculates half note at 120 BPM', () => {
      expect(durationToSeconds({ numerator: 1, denominator: 2 }, 120)).toBe(1.0);
    });

    it('calculates eighth note at 120 BPM', () => {
      expect(durationToSeconds({ numerator: 1, denominator: 8 }, 120)).toBe(0.25);
    });

    it('calculates whole note at 120 BPM', () => {
      expect(durationToSeconds({ numerator: 1, denominator: 1 }, 120)).toBe(2.0);
    });
  });

  describe('isTieEndNote', () => {
    it('returns true for a note with tieEnd: true', () => {
      expect(isTieEndNote({ type: 'note', tieEnd: true })).toBe(true);
    });

    it('returns false for a note with tieEnd: false', () => {
      expect(isTieEndNote({ type: 'note', tieEnd: false })).toBe(false);
    });

    it('returns false for a note with tieEnd undefined', () => {
      expect(isTieEndNote({ type: 'note' })).toBe(false);
    });

    it('returns false for a rest', () => {
      expect(isTieEndNote({ type: 'rest', tieEnd: true })).toBe(false);
    });

    it('counts tie-start-only notes as triggering an attack (not tie-end)', () => {
      expect(isTieEndNote({ type: 'note', tieStart: true, tieEnd: false })).toBe(false);
    });

    it('counts middle-of-tie notes (tieStart + tieEnd) as tie-end', () => {
      expect(isTieEndNote({ type: 'note', tieStart: true, tieEnd: true })).toBe(true);
    });
  });

  describe('getEditingTarget', () => {
    const buildComposition = () => {
      const trebleStave = createStave('treble');
      // Add a second voice to exercise voice-index lookup.
      trebleStave.voices.push(createVoice());
      const bassStave = createStave('bass');
      const track = createTrack('piano', 'Piano', {
        staves: [trebleStave, bassStave],
      });
      return {
        composition: createComposition('test', { tracks: [track] }),
        trackId: track.id,
        trebleStaveId: trebleStave.id,
        bassStaveId: bassStave.id,
        secondVoiceId: trebleStave.voices[1].id,
        bassVoiceId: bassStave.voices[0].id,
      };
    };

    it('returns null when composition is null', () => {
      expect(getEditingTarget(null, 'track-1', 0, 0)).toBeNull();
    });

    it('returns the requested track / stave / voice', () => {
      const { composition, trackId, trebleStaveId, secondVoiceId } = buildComposition();
      const target = getEditingTarget(composition, trackId, 0, 1);
      expect(target?.track.id).toBe(trackId);
      expect(target?.staveId).toBe(trebleStaveId);
      expect(target?.voiceId).toBe(secondVoiceId);
    });

    it('falls back to the first track when selectedTrackId is unknown', () => {
      const { composition, trackId } = buildComposition();
      const target = getEditingTarget(composition, 'missing', 0, 0);
      expect(target?.track.id).toBe(trackId);
    });

    it('falls back to the first stave when stave index is out of range', () => {
      const { composition, trackId, trebleStaveId } = buildComposition();
      const target = getEditingTarget(composition, trackId, 99, 0);
      expect(target?.staveId).toBe(trebleStaveId);
    });

    it('falls back to the first voice when voice index is out of range', () => {
      const { composition, trackId, bassStaveId, bassVoiceId } = buildComposition();
      const target = getEditingTarget(composition, trackId, 1, 99);
      expect(target?.staveId).toBe(bassStaveId);
      expect(target?.voiceId).toBe(bassVoiceId);
    });
  });

  describe('getVoiceFromTrack', () => {
    const track = createTrack('piano', 'Piano', { staves: [createStave('treble')] });
    const staveId = track.staves[0].id;
    const voiceId = track.staves[0].voices[0].id;

    it('returns the voice when stave + voice exist', () => {
      expect(getVoiceFromTrack(track, staveId, voiceId)?.id).toBe(voiceId);
    });

    it('returns undefined when stave id is missing', () => {
      expect(getVoiceFromTrack(track, 'missing', voiceId)).toBeUndefined();
    });

    it('returns undefined when voice id is missing', () => {
      expect(getVoiceFromTrack(track, staveId, 'missing')).toBeUndefined();
    });
  });
});
