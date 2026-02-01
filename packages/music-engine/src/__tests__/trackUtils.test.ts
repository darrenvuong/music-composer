import {
  getActiveTracks,
  getActiveTrackIds,
  applyTrackVolume,
  buildTrackVolumeMap,
  buildTrackInstrumentMap,
  getUniqueInstrumentIds,
} from '../trackUtils';
import { createTrack } from '../factories';

describe('Track Utilities', () => {
  describe('getActiveTracks', () => {
    it('returns all non-muted tracks when none are soloed', () => {
      const tracks = [
        { ...createTrack('piano', 'Piano'), muted: false, solo: false },
        { ...createTrack('violin', 'Violin'), muted: false, solo: false },
        { ...createTrack('cello', 'Cello'), muted: true, solo: false },
      ];

      const active = getActiveTracks(tracks);

      expect(active).toHaveLength(2);
      expect(active[0].name).toBe('Piano');
      expect(active[1].name).toBe('Violin');
    });

    it('returns only soloed tracks when some are soloed', () => {
      const tracks = [
        { ...createTrack('piano', 'Piano'), muted: false, solo: false },
        { ...createTrack('violin', 'Violin'), muted: false, solo: true },
        { ...createTrack('cello', 'Cello'), muted: false, solo: false },
      ];

      const active = getActiveTracks(tracks);

      expect(active).toHaveLength(1);
      expect(active[0].name).toBe('Violin');
    });

    it('excludes muted tracks even if soloed', () => {
      const tracks = [
        { ...createTrack('piano', 'Piano'), muted: false, solo: true },
        { ...createTrack('violin', 'Violin'), muted: true, solo: true },
      ];

      const active = getActiveTracks(tracks);

      expect(active).toHaveLength(1);
      expect(active[0].name).toBe('Piano');
    });

    it('returns empty array when all tracks are muted', () => {
      const tracks = [
        { ...createTrack('piano', 'Piano'), muted: true, solo: false },
        { ...createTrack('violin', 'Violin'), muted: true, solo: false },
      ];

      const active = getActiveTracks(tracks);

      expect(active).toHaveLength(0);
    });

    it('handles empty tracks array', () => {
      const active = getActiveTracks([]);
      expect(active).toHaveLength(0);
    });
  });

  describe('getActiveTrackIds', () => {
    it('returns set of active track IDs', () => {
      const piano = createTrack('piano', 'Piano');
      const violin = createTrack('violin', 'Violin');
      const tracks = [
        { ...piano, muted: false, solo: false },
        { ...violin, muted: true, solo: false },
      ];

      const ids = getActiveTrackIds(tracks);

      expect(ids.size).toBe(1);
      expect(ids.has(piano.id)).toBe(true);
      expect(ids.has(violin.id)).toBe(false);
    });
  });

  describe('applyTrackVolume', () => {
    it('applies full volume (1.0) unchanged', () => {
      expect(applyTrackVolume(80, 1.0)).toBe(80);
    });

    it('applies half volume (0.5)', () => {
      expect(applyTrackVolume(80, 0.5)).toBe(40);
    });

    it('applies zero volume', () => {
      expect(applyTrackVolume(80, 0)).toBe(1); // Clamped to minimum 1
    });

    it('clamps to minimum velocity of 1', () => {
      expect(applyTrackVolume(1, 0.1)).toBe(1);
    });

    it('clamps to maximum velocity of 127', () => {
      expect(applyTrackVolume(127, 1.5)).toBe(127);
    });

    it('rounds to nearest integer', () => {
      expect(applyTrackVolume(100, 0.333)).toBe(33);
    });
  });

  describe('buildTrackVolumeMap', () => {
    it('builds map of track IDs to volumes', () => {
      const piano = { ...createTrack('piano', 'Piano'), volume: 0.8 };
      const violin = { ...createTrack('violin', 'Violin'), volume: 0.6 };
      const tracks = [piano, violin];

      const volumeMap = buildTrackVolumeMap(tracks);

      expect(volumeMap.get(piano.id)).toBe(0.8);
      expect(volumeMap.get(violin.id)).toBe(0.6);
    });

    it('defaults to 1 when volume is undefined', () => {
      const piano = createTrack('piano', 'Piano');
      piano.volume = undefined;
      const tracks = [piano];

      const volumeMap = buildTrackVolumeMap(tracks);

      expect(volumeMap.get(piano.id)).toBe(1);
    });
  });

  describe('buildTrackInstrumentMap', () => {
    it('builds map of track IDs to instrument IDs', () => {
      const piano = createTrack('piano', 'Piano');
      const violin = createTrack('violin', 'Violin');
      const tracks = [piano, violin];

      const instrumentMap = buildTrackInstrumentMap(tracks);

      expect(instrumentMap[piano.id]).toBe('piano');
      expect(instrumentMap[violin.id]).toBe('violin');
    });

    it('defaults to piano when instrumentId is undefined', () => {
      const track = createTrack('piano', 'Track');
      track.instrumentId = undefined;
      const tracks = [track];

      const instrumentMap = buildTrackInstrumentMap(tracks);

      expect(instrumentMap[track.id]).toBe('piano');
    });
  });

  describe('getUniqueInstrumentIds', () => {
    it('returns unique instrument IDs', () => {
      const tracks = [
        createTrack('piano', 'Piano 1'),
        createTrack('piano', 'Piano 2'),
        createTrack('violin', 'Violin'),
      ];

      const ids = getUniqueInstrumentIds(tracks);

      expect(ids).toHaveLength(2);
      expect(ids).toContain('piano');
      expect(ids).toContain('violin');
    });

    it('handles empty array', () => {
      const ids = getUniqueInstrumentIds([]);
      expect(ids).toHaveLength(0);
    });
  });
});
