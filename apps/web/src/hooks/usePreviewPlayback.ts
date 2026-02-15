/**
 * Hook for managing short audio preview playback cycles.
 *
 * Encapsulates the common pattern of:
 *   1. Loading an audio resource (isLoading)
 *   2. Playing it for a fixed duration (isPlaying)
 *   3. Cleaning up on stop or unmount
 *
 * Used by InstrumentPreview and SoundEffectPicker.
 */
import { useState, useRef, useCallback, useEffect } from 'react';

interface UsePreviewPlaybackReturn {
  /** Whether a resource is currently being loaded. */
  isLoading: boolean;
  /** Whether audio is currently playing. */
  isPlaying: boolean;
  /**
   * Start a preview cycle: load via `loadFn`, then invoke `playFn`, then
   * automatically transition out of playing state after `duration` ms.
   */
  startPreview: (
    loadFn: () => Promise<void>,
    playFn: () => void,
    duration: number,
  ) => Promise<void>;
  /**
   * Immediately stop the current preview.
   * An optional `cleanupFn` is called to tear down any active audio.
   */
  stopPreview: (cleanupFn?: () => void) => void;
}

export function usePreviewPlayback(): UsePreviewPlaybackReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const playTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playTimeoutRef.current) {
        clearTimeout(playTimeoutRef.current);
      }
    };
  }, []);

  const stopPreview = useCallback((cleanupFn?: () => void) => {
    if (playTimeoutRef.current) {
      clearTimeout(playTimeoutRef.current);
      playTimeoutRef.current = null;
    }
    cleanupFn?.();
    setIsPlaying(false);
  }, []);

  const startPreview = useCallback(async (
    loadFn: () => Promise<void>,
    playFn: () => void,
    duration: number,
  ): Promise<void> => {
    setIsLoading(true);

    try {
      await loadFn();

      setIsLoading(false);
      setIsPlaying(true);

      playFn();

      playTimeoutRef.current = setTimeout(() => {
        setIsPlaying(false);
        playTimeoutRef.current = null;
      }, duration);
    } catch (error) {
      console.error('[usePreviewPlayback] Preview failed:', error);
      setIsLoading(false);
      setIsPlaying(false);
    }
  }, []);

  return { isLoading, isPlaying, startPreview, stopPreview };
}
