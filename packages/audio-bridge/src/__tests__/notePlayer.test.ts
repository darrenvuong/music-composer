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
