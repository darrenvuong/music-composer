/**
 * Hook for managing playback-related state.
 *
 * Extracts playback state from NotationEditor to reduce component complexity
 * and enable reuse in alternative editor views.
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { setInstrument, getNotesPlayedCount } from 'audio-bridge';
import type { InstrumentType } from 'audio-bridge';

interface UsePlaybackStateReturn {
  /** Whether metronome is enabled during playback */
  metronomeEnabled: boolean;
  /** Toggle metronome on/off */
  toggleMetronome: () => void;
  /** Currently selected instrument */
  selectedInstrument: InstrumentType;
  /** Whether instrument is currently loading */
  isInstrumentLoading: boolean;
  /** Change the selected instrument */
  changeInstrument: (instrument: InstrumentType) => Promise<void>;
  /** Number of notes that have been played */
  notesPlayedCount: number;
  /** Reset the played count (e.g., when loading new song) */
  resetPlayedCount: () => void;
  /** Update played count (call during playback) */
  updatePlayedCount: () => void;
}

/**
 * Manage playback-related state including metronome, instrument, and note counts.
 */
export function usePlaybackState(): UsePlaybackStateReturn {
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentType>('piano');
  const [isInstrumentLoading, setIsInstrumentLoading] = useState(false);
  const [notesPlayedCount, setNotesPlayedCount] = useState(0);

  // Ref-based lock to prevent race conditions when rapidly clicking instruments
  // Using ref instead of state because state updates are async and can cause race window
  const isLoadingRef = useRef(false);

  const toggleMetronome = useCallback(() => {
    setMetronomeEnabled(prev => !prev);
  }, []);

  const changeInstrument = useCallback(async (instrument: InstrumentType) => {
    if (instrument === selectedInstrument) return;
    // Check ref synchronously - prevents race window where state hasn't updated yet
    if (isLoadingRef.current) return;

    isLoadingRef.current = true;
    setIsInstrumentLoading(true);

    try {
      await setInstrument(instrument);
      setSelectedInstrument(instrument);
    } catch (error) {
      console.error('Failed to load instrument:', error);
    } finally {
      isLoadingRef.current = false;
      setIsInstrumentLoading(false);
    }
  }, [selectedInstrument]);

  const resetPlayedCount = useCallback(() => {
    setNotesPlayedCount(0);
  }, []);

  const updatePlayedCount = useCallback(() => {
    setNotesPlayedCount(getNotesPlayedCount());
  }, []);

  return {
    metronomeEnabled,
    toggleMetronome,
    selectedInstrument,
    isInstrumentLoading,
    changeInstrument,
    notesPlayedCount,
    resetPlayedCount,
    updatePlayedCount,
  };
}

/**
 * Hook for polling notes played count during playback.
 * Automatically updates the count while isPlaying is true.
 */
export function usePlaybackCountPolling(
  isPlaying: boolean,
  isPaused: boolean,
  onCountUpdate: () => void
): void {
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(onCountUpdate, 100);
    return () => clearInterval(interval);
  }, [isPlaying, onCountUpdate]);

  // Update count when playback stops
  useEffect(() => {
    if (!isPlaying && !isPaused) {
      onCountUpdate();
    }
  }, [isPlaying, isPaused, onCountUpdate]);
}
