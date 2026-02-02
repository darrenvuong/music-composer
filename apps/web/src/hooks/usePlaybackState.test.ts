/**
 * Tests for usePlaybackState and usePlaybackCountPolling hooks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('polls onCountUpdate when isPlaying is true', () => {
    const onCountUpdate = vi.fn();

    renderHook(() => usePlaybackCountPolling(true, false, onCountUpdate));

    // Fast-forward time
    vi.advanceTimersByTime(100);
    expect(onCountUpdate).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(100);
    expect(onCountUpdate).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(100);
    expect(onCountUpdate).toHaveBeenCalledTimes(3);
  });

  it('does not poll when isPlaying is false', () => {
    const onCountUpdate = vi.fn();

    renderHook(() => usePlaybackCountPolling(false, false, onCountUpdate));

    // Fast-forward time
    vi.advanceTimersByTime(500);

    // onCountUpdate should be called once for the "playback stopped" effect
    // but not for polling
    expect(onCountUpdate).toHaveBeenCalledTimes(1);
  });

  it('calls onCountUpdate when playback stops', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying, isPaused }) => usePlaybackCountPolling(isPlaying, isPaused, onCountUpdate),
      { initialProps: { isPlaying: true, isPaused: false } }
    );

    // Clear any calls from initial mount
    onCountUpdate.mockClear();

    // Stop playback (isPlaying false, isPaused false)
    rerender({ isPlaying: false, isPaused: false });

    // Should call onCountUpdate when playback stops
    expect(onCountUpdate).toHaveBeenCalled();
  });

  it('does not call onCountUpdate when pausing (isPaused true)', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying, isPaused }) => usePlaybackCountPolling(isPlaying, isPaused, onCountUpdate),
      { initialProps: { isPlaying: true, isPaused: false } }
    );

    // Clear calls from polling
    vi.advanceTimersByTime(100);
    onCountUpdate.mockClear();

    // Pause playback (isPlaying false, isPaused true)
    rerender({ isPlaying: false, isPaused: true });

    // Should NOT call onCountUpdate when pausing
    expect(onCountUpdate).not.toHaveBeenCalled();
  });

  it('cleans up interval when isPlaying changes to false', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying }) => usePlaybackCountPolling(isPlaying, false, onCountUpdate),
      { initialProps: { isPlaying: true } }
    );

    // Verify polling is happening
    vi.advanceTimersByTime(100);
    expect(onCountUpdate).toHaveBeenCalledTimes(1);

    // Stop playback - this triggers the "playback stopped" effect
    rerender({ isPlaying: false });

    // Record count after stop (includes the stop effect call)
    const countAfterStop = onCountUpdate.mock.calls.length;

    // Advance more time - no more polling should happen
    vi.advanceTimersByTime(500);

    // Count should not increase after stop (polling cleaned up)
    expect(onCountUpdate).toHaveBeenCalledTimes(countAfterStop);
  });

  it('restarts polling when playback resumes', () => {
    const onCountUpdate = vi.fn();

    const { rerender } = renderHook(
      ({ isPlaying, isPaused }) => usePlaybackCountPolling(isPlaying, isPaused, onCountUpdate),
      { initialProps: { isPlaying: true, isPaused: false } }
    );

    // Verify initial polling
    vi.advanceTimersByTime(100);
    expect(onCountUpdate).toHaveBeenCalled();
    onCountUpdate.mockClear();

    // Pause
    rerender({ isPlaying: false, isPaused: true });
    vi.advanceTimersByTime(300);
    onCountUpdate.mockClear();

    // Resume
    rerender({ isPlaying: true, isPaused: false });
    vi.advanceTimersByTime(100);

    // Polling should resume
    expect(onCountUpdate).toHaveBeenCalled();
  });

  it('polls at 100ms intervals', () => {
    const onCountUpdate = vi.fn();

    renderHook(() => usePlaybackCountPolling(true, false, onCountUpdate));

    // At 50ms - no calls yet (haven't reached first 100ms interval)
    vi.advanceTimersByTime(50);
    expect(onCountUpdate).toHaveBeenCalledTimes(0);

    // At 100ms - first call
    vi.advanceTimersByTime(50);
    expect(onCountUpdate).toHaveBeenCalledTimes(1);

    // At 200ms - second call
    vi.advanceTimersByTime(100);
    expect(onCountUpdate).toHaveBeenCalledTimes(2);

    // At 1000ms - should have 10 calls
    vi.advanceTimersByTime(800);
    expect(onCountUpdate).toHaveBeenCalledTimes(10);
  });
});
