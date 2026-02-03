/**
 * useInstrumentLoading - Track instrument loading state and provide preloading.
 *
 * Use this hook to:
 * - Preload instruments when a composition loads
 * - Show loading indicators while instruments load
 * - Disable playback until instruments are ready
 *
 * @example
 * const { preload, isReady, progress, isLoading } = useInstrumentLoading();
 *
 * // Preload when composition changes
 * useEffect(() => {
 *   const instrumentIds = composition.tracks.map(t => t.instrumentId);
 *   preload(instrumentIds);
 * }, [composition.tracks, preload]);
 *
 * // Disable play button until ready
 * <button disabled={!isReady || isLoading}>Play</button>
 *
 * // Show progress
 * {isLoading && <span>Loading instruments... {progress}%</span>}
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { instrumentLoader } from 'audio-bridge';

interface InstrumentLoadingState {
  /** Whether any instruments are currently loading */
  isLoading: boolean;
  /** Whether all requested instruments are loaded */
  isReady: boolean;
  /** Set of instrument IDs that have finished loading */
  loadedInstruments: Set<string>;
  /** Set of instrument IDs currently loading */
  loadingInstruments: Set<string>;
  /** Progress percentage 0-100 */
  progress: number;
  /** Error message if any instrument failed to load */
  error: string | null;
}

interface UseInstrumentLoadingResult extends InstrumentLoadingState {
  /** Preload a list of instruments */
  preload: (instrumentIds: string[]) => Promise<void>;
  /** Check if a specific instrument is loaded */
  isInstrumentLoaded: (instrumentId: string) => boolean;
  /** Reset state (clear error, reset progress) */
  reset: () => void;
}

/**
 * Hook to track instrument loading state and provide preloading.
 *
 * @returns Loading state and control functions
 */
export function useInstrumentLoading(): UseInstrumentLoadingResult {
  const [state, setState] = useState<InstrumentLoadingState>({
    isLoading: false,
    isReady: true, // Ready until we request something
    loadedInstruments: new Set(),
    loadingInstruments: new Set(),
    progress: 100,
    error: null,
  });

  const requestedRef = useRef<Set<string>>(new Set());
  const abortRef = useRef<AbortController | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const preload = useCallback(async (instrumentIds: string[]) => {
    // Cancel any in-progress preload
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    const uniqueIds = [...new Set(instrumentIds)];
    if (uniqueIds.length === 0) {
      setState(prev => ({ ...prev, isReady: true, progress: 100 }));
      return;
    }

    // Track what we're loading
    requestedRef.current = new Set(uniqueIds);

    // Check which are already loaded
    const alreadyLoaded = new Set<string>();
    const needsLoading: string[] = [];

    for (const id of uniqueIds) {
      if (instrumentLoader.isLoaded(id)) {
        alreadyLoaded.add(id);
      } else {
        needsLoading.push(id);
      }
    }

    // If all already loaded, we're done
    if (needsLoading.length === 0) {
      setState({
        isLoading: false,
        isReady: true,
        loadedInstruments: alreadyLoaded,
        loadingInstruments: new Set(),
        progress: 100,
        error: null,
      });
      return;
    }

    // Start loading
    setState({
      isLoading: true,
      isReady: false,
      loadedInstruments: alreadyLoaded,
      loadingInstruments: new Set(needsLoading),
      progress: Math.round((alreadyLoaded.size / uniqueIds.length) * 100),
      error: null,
    });

    // Load instruments one at a time to track progress
    let loaded = alreadyLoaded.size;
    const errors: string[] = [];

    for (const id of needsLoading) {
      if (signal.aborted) return;

      try {
        await instrumentLoader.load(id);
        loaded++;

        if (signal.aborted) return;

        setState(prev => ({
          ...prev,
          loadedInstruments: new Set(prev.loadedInstruments).add(id),
          loadingInstruments: new Set([...prev.loadingInstruments].filter(i => i !== id)),
          progress: Math.round((loaded / uniqueIds.length) * 100),
        }));
      } catch (error) {
        console.error(`[useInstrumentLoading] Failed to load ${id}:`, error);
        errors.push(id);
        loaded++; // Still count as processed for progress

        if (signal.aborted) return;

        setState(prev => ({
          ...prev,
          loadingInstruments: new Set([...prev.loadingInstruments].filter(i => i !== id)),
          progress: Math.round((loaded / uniqueIds.length) * 100),
          error: `Failed to load: ${errors.join(', ')}`,
        }));
      }
    }

    if (signal.aborted) return;

    // Done loading
    setState(prev => ({
      ...prev,
      isLoading: false,
      isReady: errors.length === 0,
    }));
  }, []);

  const isInstrumentLoaded = useCallback((instrumentId: string): boolean => {
    return instrumentLoader.isLoaded(instrumentId);
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    requestedRef.current = new Set();
    setState({
      isLoading: false,
      isReady: true,
      loadedInstruments: new Set(),
      loadingInstruments: new Set(),
      progress: 100,
      error: null,
    });
  }, []);

  return {
    ...state,
    preload,
    isInstrumentLoaded,
    reset,
  };
}
