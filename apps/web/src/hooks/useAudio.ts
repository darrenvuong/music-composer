import { useState, useCallback } from 'react';
import {
  initAudio,
  playNote as audioPlayNote,
  isAudioInitialized,
  playComposition as audioPlayComposition,
  stopPlayback as audioStopPlayback,
  pausePlayback as audioPausePlayback,
  resumePlayback as audioResumePlayback,
} from 'audio-bridge';
import type { ScheduledNote } from 'audio-bridge';
import type { Pitch, Duration, PedalEvent } from 'types';

interface PlaybackOptions {
  tempo?: number;
  pedalEvents?: PedalEvent[];
  metronome?: boolean;
  timeSignature?: { numerator: number; denominator: number };
}

interface UseAudioReturn {
  isPlaying: boolean;
  isPaused: boolean;
  playingElementId: string | null;
  ensureAudioReady: () => Promise<boolean>;
  playNote: (pitch: Pitch, duration: Duration, tempo?: number) => void;
  playComposition: (notes: ScheduledNote[], options?: PlaybackOptions) => Promise<void>;
  pausePlayback: () => void;
  resumePlayback: () => Promise<void>;
  stopPlayback: () => void;
}

/**
 * Hook for audio playback functionality.
 */
export function useAudio(): UseAudioReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [playingElementId, setPlayingElementId] = useState<string | null>(null);

  const ensureAudioReady = useCallback(async (): Promise<boolean> => {
    if (isAudioInitialized()) return true;

    try {
      await initAudio();
      return true;
    } catch (error) {
      console.warn('Failed to initialize audio:', error);
      return false;
    }
  }, []);

  const playNote = useCallback((pitch: Pitch, duration: Duration, tempo: number = 120) => {
    ensureAudioReady().then(ready => {
      if (ready) {
        audioPlayNote(pitch, duration, { tempo });
      }
    });
  }, [ensureAudioReady]);

  const playComposition = useCallback(async (notes: ScheduledNote[], options: PlaybackOptions = {}) => {
    const { tempo = 120, pedalEvents, metronome, timeSignature } = options;
    const ready = await ensureAudioReady();
    if (!ready || notes.length === 0) return;

    setIsPlaying(true);
    setIsPaused(false);

    await audioPlayComposition(notes, {
      tempo,
      pedalEvents,
      metronome,
      timeSignature,
      onNoteStart: (noteId) => setPlayingElementId(noteId ?? null),
      onComplete: () => {
        setIsPlaying(false);
        setIsPaused(false);
        setPlayingElementId(null);
      },
    });
  }, [ensureAudioReady]);

  const pausePlayback = useCallback(() => {
    audioPausePlayback();
    setIsPlaying(false);
    setIsPaused(true);
  }, []);

  const resumePlayback = useCallback(async () => {
    const resumed = await audioResumePlayback();
    if (resumed) {
      setIsPlaying(true);
      setIsPaused(false);
    }
  }, []);

  const stopPlayback = useCallback(() => {
    audioStopPlayback();
    setIsPlaying(false);
    setIsPaused(false);
    setPlayingElementId(null);
  }, []);

  return {
    isPlaying,
    isPaused,
    playingElementId,
    ensureAudioReady,
    playNote,
    playComposition,
    pausePlayback,
    resumePlayback,
    stopPlayback,
  };
}
