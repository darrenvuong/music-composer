/**
 * Smoke tests for FluidSynthRenderer.
 *
 * The real renderer relies on a WASM build of libfluidsynth which is heavy
 * and non-deterministic to load in unit tests. We mock the module so we can
 * verify the public surface (lifecycle + the soundfont-required error path)
 * without spinning up a real synth.
 */

// Mock the WASM module — the production code requires it for its side-effects
// (it sets `globalThis.Module`). An empty object is enough to keep the import alive.
jest.mock('js-synthesizer/libfluidsynth', () => ({}));

// Mock the synthesizer surface used by FluidSynthRenderer
jest.mock('js-synthesizer', () => {
  return {
    Synthesizer: jest.fn(() => ({
      init: jest.fn(),
      loadSFont: jest.fn().mockResolvedValue(undefined),
      addSMFDataToPlayer: jest.fn().mockResolvedValue(undefined),
      playPlayer: jest.fn().mockResolvedValue(undefined),
      isPlayerPlaying: jest.fn().mockReturnValue(false),
      isPlaying: jest.fn().mockReturnValue(false),
      render: jest.fn(),
      close: jest.fn(),
    })),
    waitForReady: jest.fn().mockResolvedValue(undefined),
  };
});

import {
  initializeSynthesizer,
  isSynthesizerReady,
  renderMidiToWav,
} from '../FluidSynthRenderer';

describe('FluidSynthRenderer', () => {
  describe('initializeSynthesizer / isSynthesizerReady', () => {
    it('flips ready state from false to true after first init', async () => {
      // Note: the module-level `isModuleReady` flag is shared across tests.
      // After the first initializeSynthesizer call below it stays true for
      // the remainder of the suite, which matches production behaviour.
      await initializeSynthesizer();
      expect(isSynthesizerReady()).toBe(true);
    });

    it('is idempotent — repeated calls remain ready without error', async () => {
      await initializeSynthesizer();
      await initializeSynthesizer();
      expect(isSynthesizerReady()).toBe(true);
    });
  });

  describe('renderMidiToWav', () => {
    const originalEnv = process.env.SOUNDFONT_PATH;

    afterEach(() => {
      if (originalEnv === undefined) {
        delete process.env.SOUNDFONT_PATH;
      } else {
        process.env.SOUNDFONT_PATH = originalEnv;
      }
    });

    it('throws a clear error when no soundfont path is provided', async () => {
      delete process.env.SOUNDFONT_PATH;

      await expect(
        renderMidiToWav(Buffer.from('fake midi'), {})
      ).rejects.toThrow(/Soundfont path not provided/);
    });
  });
});
