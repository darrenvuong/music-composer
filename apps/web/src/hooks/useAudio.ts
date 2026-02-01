import { useState, useCallback } from 'react';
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
import { useCompositionStore } from 'music-engine';
import type { ScheduledNote } from 'audio-bridge';
import type { Pitch, Duration, PedalEvent, Track } from 'types';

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
  /** Set of currently playing element IDs (supports simultaneous notes) */
  playingElementIds: Set<string>;
  ensureAudioReady: () => Promise<boolean>;
  playNote: (pitch: Pitch, duration: Duration, options?: PlayNoteOptions | number) => void;
  playComposition: (notes: ScheduledNote[], options?: PlaybackOptions) => Promise<void>;
  pausePlayback: () => void;
  resumePlayback: () => Promise<void>;
  stopPlayback: () => void;
}

/**
 * Get active tracks based on mute/solo state.
 * If any track is soloed, only soloed (non-muted) tracks play.
 * Otherwise, all non-muted tracks play.
 */
function getActiveTracks(tracks: Track[]): Track[] {
  const soloedTracks = tracks.filter(t => t.solo);
  if (soloedTracks.length > 0) {
    // Only soloed tracks that aren't muted
    return soloedTracks.filter(t => !t.muted);
  }
  // All non-muted tracks
  return tracks.filter(t => !t.muted);
}

/**
 * Apply track volume to note velocity.
 * Volume is 0-1, velocity is 0-127.
 */
function applyTrackVolume(velocity: number, trackVolume: number): number {
  const adjusted = Math.round(velocity * trackVolume);
  return Math.max(1, Math.min(127, adjusted)); // Keep in valid MIDI range
}

/**
 * Hook for audio playback functionality.
 * Supports multi-track playback with mute/solo/volume controls.
 */
export function useAudio(): UseAudioReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [playingElementIds, setPlayingElementIds] = useState<Set<string>>(new Set());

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
    const { tempo = 120, pedalEvents, metronome, timeSignature } = options;
    const ready = await ensureAudioReady();
    if (!ready || notes.length === 0) return;

    // Get composition to access track mute/solo/volume settings
    const composition = useCompositionStore.getState().composition;
    if (!composition) return;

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
      return;
    }

    // Preload instruments for active tracks
    const instrumentIds = [...new Set(activeTracks.map(t => t.instrumentId ?? 'piano'))];
    try {
      await instrumentLoader.preloadForComposition(instrumentIds);
    } catch (error) {
      console.warn('[useAudio] Failed to preload some instruments:', error);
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
        if (noteId) {
          setPlayingElementIds(prev => new Set(prev).add(noteId));
        }
      },
      onNoteEnd: (noteId) => {
        if (noteId) {
          setPlayingElementIds(prev => {
            const next = new Set(prev);
            next.delete(noteId);
            return next;
          });
        }
      },
      onComplete: () => {
        setIsPlaying(false);
        setIsPaused(false);
        setPlayingElementIds(new Set());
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
    setPlayingElementIds(new Set());
  }, []);

  return {
    isPlaying,
    isPaused,
    playingElementIds,
    ensureAudioReady,
    playNote,
    playComposition,
    pausePlayback,
    resumePlayback,
    stopPlayback,
  };
}
