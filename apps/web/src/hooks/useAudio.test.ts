/**
 * Tests for useAudio hook.
 * Critical tests for play/pause/stop functionality.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAudio } from './useAudio';

// Mock audio-bridge module
vi.mock('audio-bridge', () => ({
  initAudio: vi.fn().mockResolvedValue(undefined),
  playNote: vi.fn(),
  isAudioInitialized: vi.fn(() => true),
  playComposition: vi.fn().mockImplementation((_notes, _options) => {
    // Simulate async playback - don't call onComplete immediately
    return Promise.resolve();
  }),
  stopPlayback: vi.fn(),
  pausePlayback: vi.fn(),
  resumePlayback: vi.fn().mockResolvedValue(true),
  instrumentLoader: {
    getLoaded: vi.fn(() => null),
    preloadForComposition: vi.fn().mockResolvedValue(undefined),
  },
}));

// Mock music-engine
vi.mock('music-engine', () => ({
  useCompositionStore: {
    getState: vi.fn(() => ({
      composition: {
        tracks: [{ id: 'track-1', name: 'Piano', volume: 1, pan: 0, muted: false, solo: false }],
      },
    })),
  },
  getActiveTracks: vi.fn((tracks) => tracks),
  applyTrackVolume: vi.fn((velocity) => velocity),
  logger: {
    warn: vi.fn(),
    debug: vi.fn(),
    error: vi.fn(),
  },
}));

import {
  pausePlayback as audioPausePlayback,
  resumePlayback as audioResumePlayback,
  stopPlayback as audioStopPlayback,
  playComposition as audioPlayComposition,
} from 'audio-bridge';

const mockPausePlayback = vi.mocked(audioPausePlayback);
const mockResumePlayback = vi.mocked(audioResumePlayback);
const mockStopPlayback = vi.mocked(audioStopPlayback);
const mockPlayComposition = vi.mocked(audioPlayComposition);

describe('useAudio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('initial state', () => {
    it('isPlaying is false', () => {
      const { result } = renderHook(() => useAudio());
      expect(result.current.isPlaying).toBe(false);
    });

    it('isPaused is false', () => {
      const { result } = renderHook(() => useAudio());
      expect(result.current.isPaused).toBe(false);
    });

    it('attackingElementIds is empty', () => {
      const { result } = renderHook(() => useAudio());
      expect(result.current.attackingElementIds.size).toBe(0);
    });

    it('sustainingElementIds is empty', () => {
      const { result } = renderHook(() => useAudio());
      expect(result.current.sustainingElementIds.size).toBe(0);
    });
  });

  describe('pausePlayback', () => {
    it('calls audioPausePlayback from audio-bridge', () => {
      const { result } = renderHook(() => useAudio());

      act(() => {
        result.current.pausePlayback();
      });

      expect(mockPausePlayback).toHaveBeenCalled();
    });

    it('sets isPaused to true and isPlaying to false', () => {
      const { result } = renderHook(() => useAudio());

      act(() => {
        result.current.pausePlayback();
      });

      expect(result.current.isPaused).toBe(true);
      expect(result.current.isPlaying).toBe(false);
    });

    it('works during playback (critical regression test)', async () => {
      // This test verifies the bug fix: pause should work even when
      // playComposition has set the operation lock (isOperatingRef.current = true)

      const { result } = renderHook(() => useAudio());

      // Start playback - this sets isOperatingRef.current = true
      const notes = [{
        pitch: { step: 'C' as const, octave: 4 },
        duration: { numerator: 1, denominator: 4 },
        startTime: 0,
        velocity: 80,
      }];

      await act(async () => {
        // Don't await - we want playback to be "in progress"
        result.current.playComposition(notes, { tempo: 120 });
      });

      // Verify playback started
      expect(result.current.isPlaying).toBe(true);
      expect(result.current.isPaused).toBe(false);

      // Now pause during playback - this was broken before the fix
      act(() => {
        result.current.pausePlayback();
      });

      // Pause should work even during playback
      expect(mockPausePlayback).toHaveBeenCalled();
      expect(result.current.isPaused).toBe(true);
      expect(result.current.isPlaying).toBe(false);
    });
  });

  describe('resumePlayback', () => {
    it('calls audioResumePlayback from audio-bridge', async () => {
      const { result } = renderHook(() => useAudio());

      await act(async () => {
        await result.current.resumePlayback();
      });

      expect(mockResumePlayback).toHaveBeenCalled();
    });

    it('sets isPlaying to true and isPaused to false when resumed', async () => {
      const { result } = renderHook(() => useAudio());

      // First pause
      act(() => {
        result.current.pausePlayback();
      });
      expect(result.current.isPaused).toBe(true);

      // Then resume
      await act(async () => {
        await result.current.resumePlayback();
      });

      expect(result.current.isPlaying).toBe(true);
      expect(result.current.isPaused).toBe(false);
    });

    it('does not change state if resume fails', async () => {
      mockResumePlayback.mockResolvedValueOnce(false);
      const { result } = renderHook(() => useAudio());

      // First pause
      act(() => {
        result.current.pausePlayback();
      });
      expect(result.current.isPaused).toBe(true);

      // Try to resume but it fails
      await act(async () => {
        await result.current.resumePlayback();
      });

      // State should remain paused
      expect(result.current.isPlaying).toBe(false);
      expect(result.current.isPaused).toBe(true);
    });
  });

  describe('stopPlayback', () => {
    it('calls audioStopPlayback from audio-bridge', () => {
      const { result } = renderHook(() => useAudio());

      act(() => {
        result.current.stopPlayback();
      });

      expect(mockStopPlayback).toHaveBeenCalled();
    });

    it('resets all state', () => {
      const { result } = renderHook(() => useAudio());

      // First pause to set some state
      act(() => {
        result.current.pausePlayback();
      });
      expect(result.current.isPaused).toBe(true);

      // Then stop
      act(() => {
        result.current.stopPlayback();
      });

      expect(result.current.isPlaying).toBe(false);
      expect(result.current.isPaused).toBe(false);
      expect(result.current.attackingElementIds.size).toBe(0);
      expect(result.current.sustainingElementIds.size).toBe(0);
    });

    it('allows playback to restart after stop', async () => {
      const { result } = renderHook(() => useAudio());

      // Start playback
      const notes = [{
        pitch: { step: 'C' as const, octave: 4 },
        duration: { numerator: 1, denominator: 4 },
        startTime: 0,
        velocity: 80,
      }];
      await act(async () => {
        result.current.playComposition(notes, { tempo: 120 });
      });

      // Stop
      act(() => {
        result.current.stopPlayback();
      });

      // Clear the mock to check it's called again
      mockPlayComposition.mockClear();

      // Start again - should work because stop releases the lock
      await act(async () => {
        result.current.playComposition(notes, { tempo: 120 });
      });

      expect(mockPlayComposition).toHaveBeenCalled();
      expect(result.current.isPlaying).toBe(true);
    });
  });

  describe('playComposition', () => {
    it('prevents concurrent playback calls', async () => {
      const { result } = renderHook(() => useAudio());

      const notes = [{
        pitch: { step: 'C' as const, octave: 4 },
        duration: { numerator: 1, denominator: 4 },
        startTime: 0,
        velocity: 80,
      }];

      // Start first playback
      await act(async () => {
        result.current.playComposition(notes, { tempo: 120 });
      });

      mockPlayComposition.mockClear();

      // Try to start second playback while first is in progress
      await act(async () => {
        result.current.playComposition(notes, { tempo: 120 });
      });

      // Second call should be ignored (operation lock)
      expect(mockPlayComposition).not.toHaveBeenCalled();
    });

    it('sets isPlaying to true when starting', async () => {
      const { result } = renderHook(() => useAudio());

      const notes = [{
        pitch: { step: 'C' as const, octave: 4 },
        duration: { numerator: 1, denominator: 4 },
        startTime: 0,
        velocity: 80,
      }];

      await act(async () => {
        result.current.playComposition(notes, { tempo: 120 });
      });

      expect(result.current.isPlaying).toBe(true);
      expect(result.current.isPaused).toBe(false);
    });
  });
});
