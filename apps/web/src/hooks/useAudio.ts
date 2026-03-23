import { useState, useCallback, useRef, useEffect } from 'react';
import {
  initAudio,
  playNote as audioPlayNote,
  isAudioInitialized,
  playComposition as audioPlayComposition,
  stopPlayback as audioStopPlayback,
  pausePlayback as audioPausePlayback,
  resumePlayback as audioResumePlayback,
  ensureDefaultInstrument,
  instrumentLoader,
} from 'audio-bridge';
import { useCompositionStore, getActiveTracks, applyTrackVolume, logger } from 'music-engine';
import type { ScheduledNote } from 'audio-bridge';
import type { Pitch, Duration, PedalEvent, VolumeEvent } from 'types';

// Duration of the bright "attack" highlight before fading to sustain
const ATTACK_DURATION_MS = 350;

interface PlaybackOptions {
  tempo?: number;
  pedalEvents?: PedalEvent[];
  volumeEvents?: VolumeEvent[];
  metronome?: boolean;
  timeSignature?: { numerator: number; denominator: number };
  onComplete?: () => void;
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

  // --- Batched highlight updates ---
  // Accumulate changes in mutable refs, flush to React state once per frame
  const attackingRef = useRef<Set<string>>(new Set());
  const sustainingRef = useRef<Set<string>>(new Set());
  const highlightDirtyRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  const flushHighlights = useCallback(() => {
    rafIdRef.current = null;
    if (!highlightDirtyRef.current) return;
    highlightDirtyRef.current = false;
    setAttackingElementIds(new Set(attackingRef.current));
    setSustainingElementIds(new Set(sustainingRef.current));
  }, []);

  const scheduleHighlightFlush = useCallback(() => {
    highlightDirtyRef.current = true;
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(flushHighlights);
    }
  }, [flushHighlights]);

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
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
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

    ensureAudioReady().then(async ready => {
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

      // Lazy-load default instrument (piano) on first single-note use
      await ensureDefaultInstrument();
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
      const { tempo = 120, pedalEvents, volumeEvents, metronome, timeSignature, onComplete: externalOnComplete } = options;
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

      // Build per-track pedal/volume event maps from composition tracks
      const trackPedalEvents: Record<string, PedalEvent[]> = {};
      const trackVolumeEvents: Record<string, VolumeEvent[]> = {};
      for (const track of composition.tracks) {
        if (track.pedalEvents && track.pedalEvents.length > 0) {
          trackPedalEvents[track.id] = track.pedalEvents;
        }
        if (track.volumeEvents && track.volumeEvents.length > 0) {
          trackVolumeEvents[track.id] = track.volumeEvents;
        }
      }

      setIsPlaying(true);
      setIsPaused(false);

      await audioPlayComposition(adjustedNotes, {
        tempo,
        pedalEvents,
        volumeEvents,
        metronome,
        timeSignature,
        trackInstruments,
        trackPedalEvents: Object.keys(trackPedalEvents).length > 0 ? trackPedalEvents : undefined,
        trackVolumeEvents: Object.keys(trackVolumeEvents).length > 0 ? trackVolumeEvents : undefined,
        onNoteStart: (noteId) => {
          if (signal.aborted) return;
          if (noteId) {
            attackingRef.current.add(noteId);
            sustainingRef.current.add(noteId);
            scheduleHighlightFlush();

            // Schedule transition from attack to sustain-only after ATTACK_DURATION_MS
            const timeoutId = setTimeout(() => {
              if (signal.aborted) return;
              attackingRef.current.delete(noteId);
              attackTimeoutIds.current.delete(noteId);
              scheduleHighlightFlush();
            }, ATTACK_DURATION_MS);
            attackTimeoutIds.current.set(noteId, timeoutId);
          }
        },
        onNoteEnd: (noteId) => {
          if (signal.aborted) return;
          if (noteId) {
            attackingRef.current.delete(noteId);
            sustainingRef.current.delete(noteId);
            scheduleHighlightFlush();
            // Clear any pending attack timeout
            const timeoutId = attackTimeoutIds.current.get(noteId);
            if (timeoutId) {
              clearTimeout(timeoutId);
              attackTimeoutIds.current.delete(noteId);
            }
          }
        },
        onComplete: () => {
          if (signal.aborted) return;
          setIsPlaying(false);
          setIsPaused(false);
          attackingRef.current.clear();
          sustainingRef.current.clear();
          if (rafIdRef.current !== null) {
            cancelAnimationFrame(rafIdRef.current);
            rafIdRef.current = null;
          }
          setAttackingElementIds(new Set());
          setSustainingElementIds(new Set());
          clearAttackTimeouts();
          isOperatingRef.current = false;
          externalOnComplete?.();
        },
      });
    } catch (error) {
      // Release operation lock on error
      isOperatingRef.current = false;
      throw error;
    }
  }, [ensureAudioReady, clearAttackTimeouts, scheduleHighlightFlush]);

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
    attackingRef.current.clear();
    sustainingRef.current.clear();
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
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
