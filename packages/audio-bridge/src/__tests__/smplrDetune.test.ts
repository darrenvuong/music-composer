/**
 * Integration test: verifies smplr applies correct detune values for SFZ
 * regions that use the `tune` parameter (fine-tuning in cents).
 *
 * Catches the smplr@0.16.4 bug where the formula was:
 *   detune = 100 * (semitones + region.tune)   // WRONG: treats cents as semitones
 * instead of:
 *   detune = 100 * semitones + region.tune      // CORRECT: cents added directly
 *
 * The test loads a real Versilian instance with a minimal SFZ containing
 * known tune values, plays notes, and asserts the detune applied to
 * AudioBufferSourceNode stays within a sane range.
 */

// ---- Minimal SFZ with known tune values (modeled on VCSL Timpani) ----
// Two round-robin regions, pitch_keycenter=46, tune=-78 and tune=-34.
// For MIDI 45 (one semitone below keycenter):
//   Correct rr1 detune: 100 * (-1) + (-78) = -178 cents
//   Correct rr2 detune: 100 * (-1) + (-34) = -134 cents
//   Buggy   rr1 detune: 100 * (-1 + (-78)) = -7900 cents  (!!!)
//   Buggy   rr2 detune: 100 * (-1 + (-34)) = -3500 cents  (!!!)
const TEST_SFZ = [
  '<group>',
  'seq_length=2',
  '',
  '<region>',
  'sample=test_rr1.wav',
  'lokey=44',
  'hikey=48',
  'pitch_keycenter=46',
  'lovel=0',
  'hivel=127',
  'seq_position=1',
  'tune=-78',
  '',
  '<region>',
  'sample=test_rr2.wav',
  'lokey=44',
  'hikey=48',
  'pitch_keycenter=46',
  'lovel=0',
  'hivel=127',
  'seq_position=2',
  'tune=-34',
].join('\n');

// ---- Mock AudioContext and Web Audio nodes ----

function createMockAudioParam(initialValue = 0) {
  return {
    value: initialValue,
    cancelScheduledValues: jest.fn(),
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    exponentialRampToValueAtTime: jest.fn(),
    setTargetAtTime: jest.fn(),
  };
}

function createMockGainNode() {
  return {
    gain: createMockAudioParam(1),
    connect: jest.fn().mockReturnThis(),
    disconnect: jest.fn(),
  };
}

function createMockBufferSource() {
  return {
    buffer: null as unknown,
    detune: createMockAudioParam(0),
    playbackRate: createMockAudioParam(1),
    loop: false,
    loopStart: 0,
    loopEnd: 0,
    onended: null as (() => void) | null,
    connect: jest.fn().mockReturnThis(),
    disconnect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
  };
}

function createMockAudioBuffer() {
  return {
    duration: 1.0,
    length: 44100,
    numberOfChannels: 1,
    sampleRate: 44100,
    getChannelData: jest.fn().mockReturnValue(new Float32Array(44100)),
    copyFromChannel: jest.fn(),
    copyToChannel: jest.fn(),
  };
}

function createMockAudioContext() {
  return {
    currentTime: 0,
    destination: createMockGainNode(),
    state: 'running',
    sampleRate: 44100,
    baseLatency: 0.01,
    outputLatency: 0.02,
    resume: jest.fn().mockResolvedValue(undefined),
    createGain: jest.fn().mockImplementation(createMockGainNode),
    createBufferSource: jest.fn().mockImplementation(createMockBufferSource),
    createBiquadFilter: jest.fn().mockImplementation(() => ({
      type: 'lowpass',
      frequency: createMockAudioParam(350),
      Q: createMockAudioParam(1),
      connect: jest.fn().mockReturnThis(),
      disconnect: jest.fn(),
    })),
    decodeAudioData: jest.fn().mockResolvedValue(createMockAudioBuffer()),
  };
}

// ---- Mock fetch to serve our test SFZ and fake audio samples ----
// Use plain objects instead of Response constructor (not available in jsdom)
const originalFetch = global.fetch;

function fakeResponse(body: { text: string } | { arrayBuffer: ArrayBuffer }) {
  return {
    status: 200,
    ok: true,
    text: () => Promise.resolve('text' in body ? body.text : ''),
    arrayBuffer: () =>
      Promise.resolve('arrayBuffer' in body ? body.arrayBuffer : new ArrayBuffer(0)),
    json: () => Promise.resolve('text' in body ? JSON.parse(body.text) : null),
  };
}

function mockFetch(url: string | URL | Request) {
  const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;

  if (urlStr.endsWith('.sfz')) {
    return Promise.resolve(fakeResponse({ text: TEST_SFZ }));
  }

  if (urlStr.endsWith('.ogg') || urlStr.endsWith('.m4a') || urlStr.endsWith('.wav')) {
    return Promise.resolve(fakeResponse({ arrayBuffer: new ArrayBuffer(100) }));
  }

  if (urlStr.endsWith('.json')) {
    return Promise.resolve(fakeResponse({ text: '[]' }));
  }

  return Promise.resolve({ status: 404, ok: false });
}

// ---- Test ----

describe('smplr SFZ detune calculation', () => {
  let Versilian: typeof import('smplr').Versilian;

  beforeAll(() => {
    // Import smplr's actual (patched) code — NOT mocked
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const smplr = require('smplr');
    Versilian = smplr.Versilian;
  });

  beforeEach(() => {
    global.fetch = jest.fn(mockFetch) as unknown as typeof global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('applies tune as cents, not as semitones (tune values stay < 300 cents magnitude)', async () => {
    const ctx = createMockAudioContext();

    const vcsl = new Versilian(ctx as unknown as AudioContext, {
      instrument: 'test/Instrument',
    });

    await vcsl.load;

    // Play MIDI 45 twice to hit both round-robin positions
    const detuneValues: number[] = [];

    vcsl.start({ note: 45, velocity: 80 });
    vcsl.start({ note: 45, velocity: 80 });

    // Collect all detune values set on buffer sources
    for (const call of ctx.createBufferSource.mock.results) {
      const source = call.value;
      detuneValues.push(source.detune.value);
    }

    // With the bug, values would be -7900 and -3500
    // With the fix, values should be -178 and -134
    expect(detuneValues.length).toBeGreaterThanOrEqual(2);

    for (const detune of detuneValues) {
      expect(Math.abs(detune)).toBeLessThan(300);
    }
  });

  it('calculates exact detune: 100 * semitones + tune', async () => {
    const ctx = createMockAudioContext();

    const vcsl = new Versilian(ctx as unknown as AudioContext, {
      instrument: 'test/Instrument',
    });

    await vcsl.load;

    // Play MIDI 45 — one semitone below pitch_keycenter=46
    // rr1 (seq_position=1): 100 * (45-46) + (-78) = -100 + -78 = -178
    vcsl.start({ note: 45, velocity: 80 });

    const source1 = ctx.createBufferSource.mock.results[
      ctx.createBufferSource.mock.results.length - 1
    ].value;
    expect(source1.detune.value).toBe(-178);

    // rr2 (seq_position=2): 100 * (45-46) + (-34) = -100 + -34 = -134
    vcsl.start({ note: 45, velocity: 80 });

    const source2 = ctx.createBufferSource.mock.results[
      ctx.createBufferSource.mock.results.length - 1
    ].value;
    expect(source2.detune.value).toBe(-134);
  });

  it('applies zero additional detune for notes at pitch_keycenter', async () => {
    const ctx = createMockAudioContext();

    const vcsl = new Versilian(ctx as unknown as AudioContext, {
      instrument: 'test/Instrument',
    });

    await vcsl.load;

    // Play MIDI 46 — exactly at pitch_keycenter, semitones = 0
    // rr1: 100 * 0 + (-78) = -78
    vcsl.start({ note: 46, velocity: 80 });

    const source1 = ctx.createBufferSource.mock.results[
      ctx.createBufferSource.mock.results.length - 1
    ].value;
    expect(source1.detune.value).toBe(-78);

    // rr2: 100 * 0 + (-34) = -34
    vcsl.start({ note: 46, velocity: 80 });

    const source2 = ctx.createBufferSource.mock.results[
      ctx.createBufferSource.mock.results.length - 1
    ].value;
    expect(source2.detune.value).toBe(-34);
  });
});
