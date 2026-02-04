import { useState, useCallback, useRef, useEffect } from 'react';
import {
  initAudio,
  playNote as audioPlayNote,
  isAudioInitialized,
  playComposition as audioPlayComposition,
  stopPlayback as audioStopPlayback,
  pausePlayback as audioPausePlayback,
  resumePlayback as audioResumePlayback,
  instrumentLoader,
} from 'audio-bridge';
import { useCompositionStore, getActiveTracks, applyTrackVolume, logger } from 'music-engine';
import type { ScheduledNote } from 'audio-bridge';
import type { Pitch, Duration, PedalEvent } from 'types';

// Duration of the bright "attack" highlight before fading to sustain
const ATTACK_DURATION_MS = 350;

interface PlaybackOptions {
  tempo?: number;
  pedalEvents?: PedalEvent[];
  metronome?: boolean;
  timeSignature?: { numerator: number; denominator: number };
}

interface PlayNoteOptions {
  tempo?: number;
  instrumentId?: string;
}

interface UseAudioReturn {
  isPlaying: boolean;
  isPaused: boolean;
  /** Set of element IDs in attack phase (bright highlight) */
  attackingElementIds: Set<string>;
  /** Set of element IDs in sustain phase (faded highlight) */
  sustainingElementIds: Set<string>;
  ensureAudioReady: () => Promise<boolean>;
  playNote: (pitch: Pitch, duration: Duration, options?: PlayNoteOptions | number) => void;
  playComposition: (notes: ScheduledNote[], options?: PlaybackOptions) => Promise<void>;
  pausePlayback: () => void;
  resumePlayback: () => Promise<void>;
  stopPlayback: () => void;
}

// Track utilities imported from music-engine/trackUtils.ts

/**
 * Hook for audio playback functionality.
 * Supports multi-track playback with mute/solo/volume controls.
 */
export function useAudio(): UseAudioReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [attackingElementIds, setAttackingElementIds] = useState<Set<string>>(new Set());
  const [sustainingElementIds, setSustainingElementIds] = useState<Set<string>>(new Set());

  // Operation lock to prevent race conditions in play/pause/stop
  const isOperatingRef = useRef(false);

  // AbortController for cancelling async operations on unmount
  const abortControllerRef = useRef<AbortController | null>(null);

  // Track attack→sustain transition timeouts for cleanup
  const attackTimeoutIds = useRef<Map<string, NodeJS.Timeout>>(new Map());

  // Clear all attack timeouts
  const clearAttackTimeouts = useCallback(() => {
    for (const timeoutId of attackTimeoutIds.current.values()) {
      clearTimeout(timeoutId);
    }
    attackTimeoutIds.current.clear();
  }, []);

  // Cleanup on unmount: abort any pending operations and clear timeouts
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      clearAttackTimeouts();
    };
  }, [clearAttackTimeouts]);

  const ensureAudioReady = useCallback(async (): Promise<boolean> => {
    if (isAudioInitialized()) return true;

    try {
      await initAudio();
      return true;
    } catch (error) {
      logger.warn('Failed to initialize audio', { component: 'useAudio', action: 'initAudio' });
      logger.debug('Audio init error details', { error: String(error) });
      return false;
    }
  }, []);

  const playNote = useCallback((pitch: Pitch, duration: Duration, options?: PlayNoteOptions | number) => {
    // Support legacy signature: playNote(pitch, duration, tempo)
    const opts: PlayNoteOptions = typeof options === 'number'
      ? { tempo: options }
      : options ?? {};
    const { tempo = 120, instrumentId } = opts;

    ensureAudioReady().then(ready => {
      if (!ready) return;

      // If instrumentId is specified and the instrument is loaded, use it
      if (instrumentId) {
        const loadedInstrument = instrumentLoader.getLoaded(instrumentId);
        if (loadedInstrument) {
          // Convert pitch to MIDI note number
          const noteOffsets: Record<string, number> = {
            'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11
          };
          const offset = noteOffsets[pitch.step] ?? 0;
          const alter = pitch.alter ?? 0;
          const midi = 12 * (pitch.octave + 1) + offset + alter;

          // Calculate duration in seconds
          const quarterNoteSecs = 60 / tempo;
          const wholeNoteSecs = quarterNoteSecs * 4;
          const durationSecs = (duration.numerator / duration.denominator) * wholeNoteSecs;

          loadedInstrument.play({
            note: midi,
            velocity: 80,
            duration: durationSecs,
          });
          return;
        }
        // If instrument not loaded, fall back to default
      }

      // Default: use the piano instrument
      audioPlayNote(pitch, duration, { tempo });
    });
  }, [ensureAudioReady]);

  const playComposition = useCallback(async (notes: ScheduledNote[], options: PlaybackOptions = {}) => {
    // Operation lock prevents concurrent executions
    if (isOperatingRef.current) return;
    isOperatingRef.current = true;

    // Abort any previous operation and create new AbortController
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    try {
      const { tempo = 120, pedalEvents, metronome, timeSignature } = options;
      const ready = await ensureAudioReady();
      if (!ready || notes.length === 0) {
        isOperatingRef.current = false;
        return;
      }

      // Get composition to access track mute/solo/volume settings
      const composition = useCompositionStore.getState().composition;
      if (!composition) {
        isOperatingRef.current = false;
        return;
      }

      // Get active tracks (respecting mute/solo)
      const activeTracks = getActiveTracks(composition.tracks);
      const activeTrackIds = new Set(activeTracks.map(t => t.id));

      // Create track lookup for volume
      const trackVolumes = new Map<string, number>();
      for (const track of activeTracks) {
        trackVolumes.set(track.id, track.volume ?? 1);
      }

      // Filter notes to only include active tracks
      const filteredNotes = notes.filter(note => {
        // If note has no trackId, include it (backward compatibility)
        if (!note.trackId) return true;
        return activeTrackIds.has(note.trackId);
      });

      // Debug: Log track volumes
      console.log('[useAudio] Track volumes:', Object.fromEntries(trackVolumes));

      // Apply track volume to each note's velocity
      const adjustedNotes = filteredNotes.map(note => {
        const trackVolume = note.trackId ? (trackVolumes.get(note.trackId) ?? 1) : 1;
        const baseVelocity = note.velocity ?? 80;
        return {
          ...note,
          velocity: applyTrackVolume(baseVelocity, trackVolume),
        };
      });

      if (adjustedNotes.length === 0) {
        console.log('[useAudio] No notes to play after filtering');
        isOperatingRef.current = false;
        return;
      }

      // Preload instruments for active tracks
      const instrumentIds = [...new Set(activeTracks.map(t => t.instrumentId ?? 'piano'))];
      try {
        await instrumentLoader.preloadForComposition(instrumentIds);
      } catch (error) {
        logger.warn('Failed to preload some instruments, falling back to piano', {
          component: 'useAudio',
          action: 'preloadInstruments',
          instrumentIds,
        });
        // Continue anyway - fallback to piano will happen
      }

      // Build trackId → instrumentId mapping for multi-track playback
      const trackInstruments: Record<string, string> = {};
      for (const track of activeTracks) {
        trackInstruments[track.id] = track.instrumentId ?? 'piano';
      }

      // Debug: Log multi-track playback info
      console.log('[useAudio] Multi-track playback:', {
        activeTracks: activeTracks.map(t => ({ id: t.id.slice(-8), name: t.name, instrumentId: t.instrumentId })),
        trackInstruments,
        notesWithTrackIds: adjustedNotes.filter(n => n.trackId).length,
        notesWithoutTrackIds: adjustedNotes.filter(n => !n.trackId).length,
        uniqueTrackIds: [...new Set(adjustedNotes.map(n => n.trackId).filter(Boolean))],
      });

      setIsPlaying(true);
      setIsPaused(false);

      await audioPlayComposition(adjustedNotes, {
        tempo,
        pedalEvents,
        metronome,
        timeSignature,
        trackInstruments,
        onNoteStart: (noteId) => {
          // Skip setState if aborted (component unmounting)
          if (signal.aborted) return;
          if (noteId) {
            // Add to both attacking (bright) and sustaining (will show after attack ends)
            setAttackingElementIds(prev => new Set(prev).add(noteId));
            setSustainingElementIds(prev => new Set(prev).add(noteId));

            // Schedule transition from attack to sustain-only after ATTACK_DURATION_MS
            const timeoutId = setTimeout(() => {
              // Skip setState if aborted
              if (signal.aborted) return;
              setAttackingElementIds(prev => {
                const next = new Set(prev);
                next.delete(noteId);
                return next;
              });
              attackTimeoutIds.current.delete(noteId);
            }, ATTACK_DURATION_MS);
            attackTimeoutIds.current.set(noteId, timeoutId);
          }
        },
        onNoteEnd: (noteId) => {
          // Skip setState if aborted (component unmounting)
          if (signal.aborted) return;
          if (noteId) {
            // Remove from both sets
            setAttackingElementIds(prev => {
              const next = new Set(prev);
              next.delete(noteId);
              return next;
            });
            setSustainingElementIds(prev => {
              const next = new Set(prev);
              next.delete(noteId);
              return next;
            });
            // Clear any pending attack timeout
            const timeoutId = attackTimeoutIds.current.get(noteId);
            if (timeoutId) {
              clearTimeout(timeoutId);
              attackTimeoutIds.current.delete(noteId);
            }
          }
        },
        onComplete: () => {
          // Skip setState if aborted (component unmounting)
          if (signal.aborted) return;
          setIsPlaying(false);
          setIsPaused(false);
          setAttackingElementIds(new Set());
          setSustainingElementIds(new Set());
          clearAttackTimeouts();
          // Release operation lock on completion
          isOperatingRef.current = false;
        },
      });
    } catch (error) {
      // Release operation lock on error
      isOperatingRef.current = false;
      throw error;
    }
  }, [ensureAudioReady, clearAttackTimeouts]);

  const pausePlayback = useCallback(() => {
    // Note: We intentionally do NOT check isOperatingRef here.
    // Pause should work during playback (when the lock is held).
    // The lock prevents overlapping play operations, not pause.
    audioPausePlayback();
    setIsPlaying(false);
    setIsPaused(true);
  }, []);

  const resumePlayback = useCallback(async () => {
    // Note: We intentionally do NOT check isOperatingRef here.
    // Resume should work when paused (lock may still be held from play).
    const resumed = await audioResumePlayback();
    if (resumed) {
      setIsPlaying(true);
      setIsPaused(false);
    }
  }, []);

  const stopPlayback = useCallback(() => {
    // Abort any pending async operations
    abortControllerRef.current?.abort();
    audioStopPlayback();
    setIsPlaying(false);
    setIsPaused(false);
    setAttackingElementIds(new Set());
    setSustainingElementIds(new Set());
    clearAttackTimeouts();
    // Always release operation lock on stop to allow restarting
    isOperatingRef.current = false;
  }, [clearAttackTimeouts]);

  return {
    isPlaying,
    isPaused,
    attackingElementIds,
    sustainingElementIds,
    ensureAudioReady,
    playNote,
    playComposition,
    pausePlayback,
    resumePlayback,
    stopPlayback,
  };
}
