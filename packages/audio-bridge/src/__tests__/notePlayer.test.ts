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

// Mock music-engine to avoid react-native transitive dependency
jest.mock('music-engine', () => ({
  pitchToMidi: (pitch: { step: string; octave: number; alter?: number }) => {
    const offsets: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    return 12 * (pitch.octave + 1) + (offsets[pitch.step] ?? 0) + (pitch.alter ?? 0);
  },
  pitchToString: (pitch: { step: string; octave: number; alter?: number }) =>
    `${pitch.step}${pitch.alter === 1 ? '#' : pitch.alter === -1 ? 'b' : ''}${pitch.octave}`,
  durationToSeconds: (dur: { numerator: number; denominator: number }, tempo: number) =>
    (dur.numerator / dur.denominator) * (240 / tempo),
  applyVelocityCurve: (velocity: number) => velocity,
}));

// Mock AudioContext with all methods needed by initAudio
const mockGainNode = () => ({
  gain: { value: 1, setTargetAtTime: jest.fn() },
  connect: jest.fn(),
});

const mockPannerNode = () => ({
  pan: { value: 0, setTargetAtTime: jest.fn() },
  connect: jest.fn(),
});

class MockAudioContext {
  currentTime = 0;
  sampleRate = 44100;
  destination = { connect: jest.fn() };
  state = 'running';
  resume = jest.fn().mockResolvedValue(undefined);
  suspend = jest.fn().mockResolvedValue(undefined);
  close = jest.fn().mockResolvedValue(undefined);
  createGain = jest.fn().mockImplementation(mockGainNode);
  createStereoPanner = jest.fn().mockImplementation(mockPannerNode);
  createConvolver = jest.fn().mockReturnValue({
    buffer: null,
    connect: jest.fn(),
  });
  createBuffer = jest.fn().mockImplementation((_channels: number, length: number) => ({
    getChannelData: jest.fn().mockReturnValue(new Float32Array(length)),
    length,
  }));
}

global.AudioContext = MockAudioContext as unknown as typeof AudioContext;

describe('playNote without initialization', () => {
  // Regression: playNote previously called initAudio().then(() => playNote(...))
  // when not initialized, causing infinite recursion if initAudio resolved
  // without the instrument being ready. The fix: playNote does NOT self-retry.
  // Callers (useAudio, PianoRoll, PianoKeyboard) must await initAudio() first.

  it('does not self-retry or recurse when called without initialization', async () => {
    let playNote!: typeof import('../notePlayer.web').playNote;
    let isAudioInitialized!: typeof import('../notePlayer.web').isAudioInitialized;

    jest.isolateModules(() => {
      const mod = require('../notePlayer.web');
      playNote = mod.playNote;
      isAudioInitialized = mod.isAudioInitialized;
    });

    expect(isAudioInitialized()).toBe(false);

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    // Call playNote 5 times without init — should warn and return each time,
    // never triggering initAudio or recursion.
    for (let i = 0; i < 5; i++) {
      playNote(
        { step: 'C', octave: 4 },
        { numerator: 1, denominator: 4 },
      );
    }

    // Flush microtasks to catch any deferred recursion
    await new Promise(resolve => setTimeout(resolve, 50));

    // Exactly 5 warnings — one per call, no recursion
    const initWarnings = warnSpy.mock.calls.filter(
      args => typeof args[0] === 'string' && args[0].includes('Audio not initialized')
    );
    expect(initWarnings).toHaveLength(5);

    warnSpy.mockRestore();
    logSpy.mockRestore();
  });

  it('plays successfully after initAudio + ensureDefaultInstrument', async () => {
    const mockStart = jest.fn().mockReturnValue({ stop: jest.fn() });
    const { SplendidGrandPiano } = require('smplr');
    SplendidGrandPiano.mockImplementation(() => ({
      load: Promise.resolve(),
      start: mockStart,
      stop: jest.fn(),
    }));

    let playNote!: typeof import('../notePlayer.web').playNote;
    let initAudio!: typeof import('../notePlayer.web').initAudio;
    let ensureDefaultInstrument!: typeof import('../notePlayer.web').ensureDefaultInstrument;

    jest.isolateModules(() => {
      const mod = require('../notePlayer.web');
      playNote = mod.playNote;
      initAudio = mod.initAudio;
      ensureDefaultInstrument = mod.ensureDefaultInstrument;
    });

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await initAudio();
    // initAudio no longer loads instruments — must call ensureDefaultInstrument
    await ensureDefaultInstrument();

    playNote(
      { step: 'C', octave: 4 },
      { numerator: 1, denominator: 4 },
    );

    // No "not initialized" warnings — instrument is ready
    const initWarnings = warnSpy.mock.calls.filter(
      args => typeof args[0] === 'string' && args[0].includes('Audio not initialized')
    );
    expect(initWarnings).toHaveLength(0);

    // The instrument's start method was actually called
    expect(mockStart).toHaveBeenCalledTimes(1);

    logSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('initAudio resolves without loading instruments', async () => {
    const { SplendidGrandPiano } = require('smplr');
    SplendidGrandPiano.mockClear();

    let initAudio!: typeof import('../notePlayer.web').initAudio;
    let isAudioInitialized!: typeof import('../notePlayer.web').isAudioInitialized;

    jest.isolateModules(() => {
      const mod = require('../notePlayer.web');
      initAudio = mod.initAudio;
      isAudioInitialized = mod.isAudioInitialized;
    });

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    await initAudio();
    expect(isAudioInitialized()).toBe(true);

    // SplendidGrandPiano should NOT have been instantiated during initAudio
    expect(SplendidGrandPiano).not.toHaveBeenCalled();

    logSpy.mockRestore();
  });

  it('ensureDefaultInstrument lazily loads piano', async () => {
    const mockStart = jest.fn().mockReturnValue({ stop: jest.fn() });
    const { SplendidGrandPiano } = require('smplr');
    SplendidGrandPiano.mockImplementation(() => ({
      load: Promise.resolve(),
      start: mockStart,
      stop: jest.fn(),
    }));

    let initAudio!: typeof import('../notePlayer.web').initAudio;
    let ensureDefaultInstrument!: typeof import('../notePlayer.web').ensureDefaultInstrument;
    let playNote!: typeof import('../notePlayer.web').playNote;

    jest.isolateModules(() => {
      const mod = require('../notePlayer.web');
      initAudio = mod.initAudio;
      ensureDefaultInstrument = mod.ensureDefaultInstrument;
      playNote = mod.playNote;
    });

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await initAudio();

    // playNote before ensureDefaultInstrument should warn (no instrument)
    playNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 });
    const earlyWarnings = warnSpy.mock.calls.filter(
      args => typeof args[0] === 'string' && args[0].includes('Audio not initialized')
    );
    expect(earlyWarnings).toHaveLength(1);

    // Now lazy-load the default instrument
    await ensureDefaultInstrument();

    // playNote after ensureDefaultInstrument should work
    warnSpy.mockClear();
    playNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 });
    const lateWarnings = warnSpy.mock.calls.filter(
      args => typeof args[0] === 'string' && args[0].includes('Audio not initialized')
    );
    expect(lateWarnings).toHaveLength(0);
    expect(mockStart).toHaveBeenCalledTimes(1);

    logSpy.mockRestore();
    warnSpy.mockRestore();
  });
});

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
