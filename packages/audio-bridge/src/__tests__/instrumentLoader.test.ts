/**
 * Tests for InstrumentLoader AudioContext management.
 * Ensures shared AudioContext is required for proper timing synchronization.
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
  CacheStorage: jest.fn().mockImplementation(() => ({})),
}));

// Import after mocking
import { InstrumentLoader } from '../instrumentLoader';

// Mock AudioContext
class MockGainNode {
  gain = { value: 1.0 };
  connect = jest.fn();
}

class MockAudioContext {
  currentTime = 0;
  destination = {};
  state = 'running' as const;
  baseLatency = 0.01;
  outputLatency = 0.02;
  resume = jest.fn().mockResolvedValue(undefined);
  suspend = jest.fn().mockResolvedValue(undefined);
  close = jest.fn().mockResolvedValue(undefined);
  createGain = jest.fn().mockImplementation(() => new MockGainNode());
}

describe('InstrumentLoader', () => {
  let loader: InstrumentLoader;

  beforeEach(() => {
    loader = new InstrumentLoader();
  });

  describe('AudioContext management', () => {
    it('throws error when getAudioContext called without setAudioContext', () => {
      // This test ensures we catch regressions where someone might remove
      // the AudioContext requirement, which would cause timing sync issues
      expect(() => loader.getAudioContext()).toThrow(
        'AudioContext not set. Call setAudioContext() before loading instruments.'
      );
    });

    it('returns the context after setAudioContext is called', () => {
      const mockContext = new MockAudioContext() as unknown as AudioContext;
      loader.setAudioContext(mockContext);

      const result = loader.getAudioContext();
      expect(result).toBe(mockContext);
    });

    it('load() throws when AudioContext not set', async () => {
      // Attempting to load without setting context should fail
      await expect(loader.load('piano')).rejects.toThrow(
        'AudioContext not set'
      );
    });

    it('load() succeeds after setAudioContext', async () => {
      const mockContext = new MockAudioContext() as unknown as AudioContext;
      loader.setAudioContext(mockContext);

      // Should not throw
      const instrument = await loader.load('piano');
      expect(instrument).toBeDefined();
      expect(instrument.play).toBeDefined();
      expect(instrument.stop).toBeDefined();
    });
  });

  describe('Instrument caching', () => {
    it('returns cached instrument on second load', async () => {
      const mockContext = new MockAudioContext() as unknown as AudioContext;
      loader.setAudioContext(mockContext);

      const first = await loader.load('piano');
      const second = await loader.load('piano');

      expect(first).toBe(second);
    });

    it('isLoaded returns true after loading', async () => {
      const mockContext = new MockAudioContext() as unknown as AudioContext;
      loader.setAudioContext(mockContext);

      expect(loader.isLoaded('piano')).toBe(false);
      await loader.load('piano');
      expect(loader.isLoaded('piano')).toBe(true);
    });

    it('clearAll removes loaded instruments', async () => {
      const mockContext = new MockAudioContext() as unknown as AudioContext;
      loader.setAudioContext(mockContext);

      await loader.load('piano');
      expect(loader.isLoaded('piano')).toBe(true);

      loader.clearAll();
      expect(loader.isLoaded('piano')).toBe(false);
    });
  });

  describe('Unknown instruments', () => {
    it('throws for unknown instrument ID', async () => {
      const mockContext = new MockAudioContext() as unknown as AudioContext;
      loader.setAudioContext(mockContext);

      // kazoo is not in VCSL_MAP so it defaults to GM, then fails GM lookup
      await expect(loader.load('kazoo')).rejects.toThrow(
        'Unknown GM instrument: "kazoo"'
      );
    });
  });
});
