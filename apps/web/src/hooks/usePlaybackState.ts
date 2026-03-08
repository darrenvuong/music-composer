/**
 * Hook for managing playback-related state.
 *
 * Extracts playback state from NotationEditor to reduce component complexity
 * and enable reuse in alternative editor views.
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { setInstrument, getNotesPlayedCount } from 'audio-bridge';
import type { InstrumentType } from 'audio-bridge';
import { useOperationLock } from './useOperationLock';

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
  const { withLock } = useOperationLock();

  const toggleMetronome = useCallback(() => {
    setMetronomeEnabled(prev => !prev);
  }, []);

  const changeInstrument = useCallback(async (instrument: InstrumentType) => {
    if (instrument === selectedInstrument) return;

    await withLock(async () => {
      setIsInstrumentLoading(true);
      try {
        await setInstrument(instrument);
        setSelectedInstrument(instrument);
      } catch (error) {
        console.error('Failed to load instrument:', error);
      } finally {
        setIsInstrumentLoading(false);
      }
    });
  }, [selectedInstrument, withLock]);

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
 * Hook for updating notes played count during and after playback.
 * Polls every 500ms while playing so the debug panel shows a live count,
 * and does a final update when playback stops.
 */
export function usePlaybackCountPolling(
  isPlaying: boolean,
  isPaused: boolean,
  onCountUpdate: () => void
): void {
  const wasPlayingRef = useRef(false);

  // Poll during playback
  useEffect(() => {
    if (!isPlaying) return;
    onCountUpdate();
    const id = setInterval(onCountUpdate, 500);
    return () => clearInterval(id);
  }, [isPlaying, onCountUpdate]);

  // Final update when playback stops
  useEffect(() => {
    if (isPlaying) {
      wasPlayingRef.current = true;
    } else if (wasPlayingRef.current && !isPaused) {
      wasPlayingRef.current = false;
      onCountUpdate();
    }
  }, [isPlaying, isPaused, onCountUpdate]);
}
