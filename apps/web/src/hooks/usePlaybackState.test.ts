/**
 * Tests for usePlaybackState and usePlaybackCountPolling hooks.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlaybackState, usePlaybackCountPolling } from './usePlaybackState';

// Mock audio-bridge module
vi.mock('audio-bridge', () => ({
  setInstrument: vi.fn(),
  getNotesPlayedCount: vi.fn(() => 0),
}));

import { setInstrument, getNotesPlayedCount } from 'audio-bridge';

const mockSetInstrument = vi.mocked(setInstrument);
const mockGetNotesPlayedCount = vi.mocked(getNotesPlayedCount);

describe('usePlaybackState', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSetInstrument.mockResolvedValue(undefined);
    mockGetNotesPlayedCount.mockReturnValue(0);
  });

  describe('initial state', () => {
    it('metronomeEnabled is false', () => {
      const { result } = renderHook(() => usePlaybackState());
      expect(result.current.metronomeEnabled).toBe(false);
    });

    it('selectedInstrument is piano', () => {
      const { result } = renderHook(() => usePlaybackState());
      expect(result.current.selectedInstrument).toBe('piano');
    });

    it('isInstrumentLoading is false', () => {
      const { result } = renderHook(() => usePlaybackState());
      expect(result.current.isInstrumentLoading).toBe(false);
    });

    it('notesPlayedCount is 0', () => {
      const { result } = renderHook(() => usePlaybackState());
      expect(result.current.notesPlayedCount).toBe(0);
    });
  });

  describe('toggleMetronome', () => {
    it('toggles metronomeEnabled to true', () => {
      const { result } = renderHook(() => usePlaybackState());

      act(() => {
        result.current.toggleMetronome();
      });

      expect(result.current.metronomeEnabled).toBe(true);
    });

    it('toggles back to false when called again', () => {
      const { result } = renderHook(() => usePlaybackState());

      act(() => {
        result.current.toggleMetronome();
      });
      expect(result.current.metronomeEnabled).toBe(true);

      act(() => {
        result.current.toggleMetronome();
      });
      expect(result.current.metronomeEnabled).toBe(false);
    });
  });

  describe('changeInstrument', () => {
    it('calls setInstrument from audio-bridge', async () => {
      const { result } = renderHook(() => usePlaybackState());

      await act(async () => {
        await result.current.changeInstrument('strings');
      });

      expect(mockSetInstrument).toHaveBeenCalledWith('strings');
    });

    it('updates selectedInstrument after loading', async () => {
      const { result } = renderHook(() => usePlaybackState());

      await act(async () => {
        await result.current.changeInstrument('organ');
      });

      expect(result.current.selectedInstrument).toBe('organ');
    });

    it('sets isInstrumentLoading during load', async () => {
      // Create a deferred promise to control timing
      let resolveLoad: () => void;
      const loadPromise = new Promise<void>((resolve) => {
        resolveLoad = resolve;
      });
      mockSetInstrument.mockReturnValue(loadPromise);

      const { result } = renderHook(() => usePlaybackState());

      // Start loading (don't await)
      let changePromise: Promise<void>;
      act(() => {
        changePromise = result.current.changeInstrument('electric-piano');
      });

      // Should be loading now
      expect(result.current.isInstrumentLoading).toBe(true);

      // Complete the load
      await act(async () => {
        resolveLoad!();
        await changePromise;
      });

      // Should no longer be loading
      expect(result.current.isInstrumentLoading).toBe(false);
    });

    it('handles load errors gracefully without throwing', async () => {
      mockSetInstrument.mockRejectedValue(new Error('Failed to load'));

      const { result } = renderHook(() => usePlaybackState());

      // Should not throw
      await act(async () => {
        await result.current.changeInstrument('synth');
      });

      // Should still be in a valid state
      expect(result.current.isInstrumentLoading).toBe(false);
      // selectedInstrument remains unchanged because load failed
      expect(result.current.selectedInstrument).toBe('piano');
    });

    it('ignores duplicate instrument changes', async () => {
      const { result } = renderHook(() => usePlaybackState());

      await act(async () => {
        await result.current.changeInstrument('piano');
      });

      expect(mockSetInstrument).not.toHaveBeenCalled();
    });

    it('ignores changes while another instrument is loading', async () => {
      let resolveFirst: () => void;
      const firstLoadPromise = new Promise<void>((resolve) => {
        resolveFirst = resolve;
      });
      mockSetInstrument.mockReturnValueOnce(firstLoadPromise);

      const { result } = renderHook(() => usePlaybackState());

      // Start first load
      act(() => {
        result.current.changeInstrument('strings');
      });

      // Try to start second load while first is in progress
      act(() => {
        result.current.changeInstrument('organ');
      });

      // setInstrument should only be called once (for strings)
      expect(mockSetInstrument).toHaveBeenCalledTimes(1);
      expect(mockSetInstrument).toHaveBeenCalledWith('strings');

      // Clean up
      await act(async () => {
        resolveFirst!();
      });
    });
  });

  describe('note count functions', () => {
    it('resetPlayedCount sets count to 0', () => {
      const { result } = renderHook(() => usePlaybackState());

      // First set a count by calling updatePlayedCount
      mockGetNotesPlayedCount.mockReturnValue(5);
      act(() => {
        result.current.updatePlayedCount();
      });
      expect(result.current.notesPlayedCount).toBe(5);

      // Now reset
      act(() => {
        result.current.resetPlayedCount();
      });
      expect(result.current.notesPlayedCount).toBe(0);
    });

    it('updatePlayedCount reads from getNotesPlayedCount', () => {
      const { result } = renderHook(() => usePlaybackState());

      mockGetNotesPlayedCount.mockReturnValue(10);
      act(() => {
        result.current.updatePlayedCount();
      });

      expect(mockGetNotesPlayedCount).toHaveBeenCalled();
      expect(result.current.notesPlayedCount).toBe(10);
    });

    it('updatePlayedCount reflects changing counts', () => {
      const { result } = renderHook(() => usePlaybackState());

      mockGetNotesPlayedCount.mockReturnValue(3);
      act(() => {
        result.current.updatePlayedCount();
      });
      expect(result.current.notesPlayedCount).toBe(3);

      mockGetNotesPlayedCount.mockReturnValue(7);
      act(() => {
        result.current.updatePlayedCount();
      });
      expect(result.current.notesPlayedCount).toBe(7);
    });
  });
});

describe('usePlaybackCountPolling', () => {
  it('calls onCountUpdate immediately when playback starts', () => {
    const onCountUpdate = vi.fn();

    renderHook(() => usePlaybackCountPolling(true, false, onCountUpdate));

    // Polling effect fires once immediately so the live count isn't stale
    // for the first 500ms; subsequent calls come from the interval.
    expect(onCountUpdate).toHaveBeenCalledTimes(1);
  });

  it('does not call onCountUpdate when initially not playing', () => {
    const onCountUpdate = vi.fn();

    renderHook(() => usePlaybackCountPolling(false, false, onCountUpdate));

    // wasPlayingRef is false, so no update
    expect(onCountUpdate).not.toHaveBeenCalled();
  });

  it('calls onCountUpdate once when playback stops', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying, isPaused }) => usePlaybackCountPolling(isPlaying, isPaused, onCountUpdate),
      { initialProps: { isPlaying: true, isPaused: false } }
    );

    onCountUpdate.mockClear();

    // Stop playback
    rerender({ isPlaying: false, isPaused: false });

    expect(onCountUpdate).toHaveBeenCalledTimes(1);
  });

  it('does not call onCountUpdate when pausing', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying, isPaused }) => usePlaybackCountPolling(isPlaying, isPaused, onCountUpdate),
      { initialProps: { isPlaying: true, isPaused: false } }
    );

    onCountUpdate.mockClear();

    // Pause (isPaused = true)
    rerender({ isPlaying: false, isPaused: true });

    expect(onCountUpdate).not.toHaveBeenCalled();
  });

  it('calls onCountUpdate when resuming then stopping', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying, isPaused }) => usePlaybackCountPolling(isPlaying, isPaused, onCountUpdate),
      { initialProps: { isPlaying: true, isPaused: false } }
    );

    // Pause
    rerender({ isPlaying: false, isPaused: true });
    onCountUpdate.mockClear();

    // Resume — polling restarts and fires immediate live-count update
    rerender({ isPlaying: true, isPaused: false });

    // Stop — final update fires once
    rerender({ isPlaying: false, isPaused: false });

    expect(onCountUpdate).toHaveBeenCalledTimes(2);
  });
});
