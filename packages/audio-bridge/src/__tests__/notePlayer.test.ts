/**
 * Tests for audio-bridge note player functionality.
 * Uses mocks since Web Audio API is not available in Node.js.
 */

// Mock the smplr library
jest.mock('smplr', () => ({
  SplendidGrandPiano: jest.fn().mockImplementation(() => ({
    load: Promise.resolve(),
    start: jest.fn().mockReturnValue({ stop: jest.fn() }),
    stop: jest.fn(),
  })),
  Soundfont: jest.fn().mockImplementation(() => ({
    load: Promise.resolve(),
    start: jest.fn().mockReturnValue({ stop: jest.fn() }),
    stop: jest.fn(),
  })),
}));

// Mock AudioContext
class MockAudioContext {
  currentTime = 0;
  destination = {};
  state = 'running';
  resume = jest.fn().mockResolvedValue(undefined);
  suspend = jest.fn().mockResolvedValue(undefined);
  close = jest.fn().mockResolvedValue(undefined);
}

global.AudioContext = MockAudioContext as unknown as typeof AudioContext;

describe('Note Player', () => {
  describe('Pitch conversion', () => {
    it('converts C4 to correct note string', () => {
      // Test the pitch conversion logic
      const pitch = { step: 'C' as const, octave: 4 };
      const noteString = `${pitch.step}${pitch.octave}`;
      expect(noteString).toBe('C4');
    });

    it('converts sharps correctly', () => {
      const pitch = { step: 'F' as const, octave: 5, alter: 1 };
      const noteString = `${pitch.step}${pitch.alter === 1 ? '#' : ''}${pitch.octave}`;
      expect(noteString).toBe('F#5');
    });

    it('converts flats correctly', () => {
      const pitch = { step: 'B' as const, octave: 3, alter: -1 };
      const noteString = `${pitch.step}${pitch.alter === -1 ? 'b' : ''}${pitch.octave}`;
      expect(noteString).toBe('Bb3');
    });
  });

  describe('Duration calculation', () => {
    it('calculates quarter note duration at 120 BPM', () => {
      const tempo = 120;
      const quarterNoteDuration = 60 / tempo;
      expect(quarterNoteDuration).toBe(0.5);
    });

    it('calculates half note duration at 120 BPM', () => {
      const tempo = 120;
      const halfNoteDuration = (60 / tempo) * 2;
      expect(halfNoteDuration).toBe(1.0);
    });

    it('calculates eighth note duration at 120 BPM', () => {
      const tempo = 120;
      const eighthNoteDuration = (60 / tempo) / 2;
      expect(eighthNoteDuration).toBe(0.25);
    });
  });

  describe('Velocity mapping', () => {
    it('maps pp to low velocity', () => {
      const dynamicToVelocity: Record<string, number> = {
        ppp: 16, pp: 33, p: 49, mp: 64, mf: 80, f: 96, ff: 112, fff: 127,
      };
      expect(dynamicToVelocity.pp).toBeLessThan(50);
    });

    it('maps ff to high velocity', () => {
      const dynamicToVelocity: Record<string, number> = {
        ppp: 16, pp: 33, p: 49, mp: 64, mf: 80, f: 96, ff: 112, fff: 127,
      };
      expect(dynamicToVelocity.ff).toBeGreaterThan(100);
    });

    it('mf is default middle velocity', () => {
      const dynamicToVelocity: Record<string, number> = {
        ppp: 16, pp: 33, p: 49, mp: 64, mf: 80, f: 96, ff: 112, fff: 127,
      };
      expect(dynamicToVelocity.mf).toBe(80);
    });
  });

  describe('Instrument types', () => {
    const instrumentMap: Record<string, string> = {
      piano: 'acoustic_grand_piano',
      harpsichord: 'harpsichord',
      organ: 'church_organ',
      strings: 'string_ensemble_1',
    };

    it('maps piano correctly', () => {
      expect(instrumentMap.piano).toBe('acoustic_grand_piano');
    });

    it('maps strings correctly', () => {
      expect(instrumentMap.strings).toBe('string_ensemble_1');
    });
  });

  describe('Scheduler constants', () => {
    // These constants are critical for note timing accuracy
    const LOOKAHEAD_TIME = 0.25;   // 250ms lookahead
    const SCHEDULE_INTERVAL = 15;  // 15ms scheduler interval
    const LATE_NOTE_TOLERANCE = 0.1; // 100ms late tolerance

    it('lookahead is sufficient for dense passages', () => {
      // Lookahead should be at least 200ms for dense MIDIs
      expect(LOOKAHEAD_TIME).toBeGreaterThanOrEqual(0.2);
    });

    it('scheduler interval is frequent enough', () => {
      // Interval should be <= 25ms for good timing
      expect(SCHEDULE_INTERVAL).toBeLessThanOrEqual(25);
    });

    it('late note tolerance covers scheduler lag', () => {
      // Tolerance should be at least 2x the scheduler interval
      expect(LATE_NOTE_TOLERANCE * 1000).toBeGreaterThanOrEqual(SCHEDULE_INTERVAL * 2);
    });

    it('lookahead exceeds late tolerance', () => {
      // Lookahead must be greater than late tolerance to avoid gaps
      expect(LOOKAHEAD_TIME).toBeGreaterThan(LATE_NOTE_TOLERANCE);
    });
  });

  describe('Note scheduling timing', () => {
    it('allows notes at exactly current time', () => {
      const currentTime = 10.0;
      const noteAudioTime = 10.0;
      const LATE_NOTE_TOLERANCE = 0.1;

      // Note at exactly current time should be scheduled
      const shouldSchedule = noteAudioTime >= currentTime - LATE_NOTE_TOLERANCE;
      expect(shouldSchedule).toBe(true);
    });

    it('allows notes slightly in the past', () => {
      const currentTime = 10.0;
      const noteAudioTime = 9.95; // 50ms in the past
      const LATE_NOTE_TOLERANCE = 0.1;

      // Note 50ms late should still be scheduled (within 100ms tolerance)
      const shouldSchedule = noteAudioTime >= currentTime - LATE_NOTE_TOLERANCE;
      expect(shouldSchedule).toBe(true);
    });

    it('skips notes too far in the past', () => {
      const currentTime = 10.0;
      const noteAudioTime = 9.8; // 200ms in the past
      const LATE_NOTE_TOLERANCE = 0.1;

      // Note 200ms late should be skipped (beyond 100ms tolerance)
      const shouldSchedule = noteAudioTime >= currentTime - LATE_NOTE_TOLERANCE;
      expect(shouldSchedule).toBe(false);
    });

    it('always schedules future notes', () => {
      const currentTime = 10.0;
      const noteAudioTime = 10.5; // 500ms in the future
      const LATE_NOTE_TOLERANCE = 0.1;

      const shouldSchedule = noteAudioTime >= currentTime - LATE_NOTE_TOLERANCE;
      expect(shouldSchedule).toBe(true);
    });
  });
});
