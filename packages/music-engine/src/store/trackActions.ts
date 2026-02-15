import type { Track, ViewMode } from 'types';
import type { CompositionState } from './compositionStore';
import { createTrack } from '../factories';

/**
 * Creates track management actions for the composition store.
 * Handles adding/removing tracks, reordering, and per-track property updates
 * (volume, pan, mute, solo, view mode).
 */
export function createTrackActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  _get: () => CompositionState
) {
  return {
    addTrack: (track: Track) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: [...state.composition.tracks, track],
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    removeTrack: (trackId: string) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.filter((t) => t.id !== trackId),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    addTrackWithInstrument: (instrumentId: string, name?: string) => {
      const track = createTrack(instrumentId, name);
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: [...state.composition.tracks, track],
            updatedAt: new Date().toISOString(),
          },
        };
      });
      return track.id;
    },

    reorderTracks: (trackIds: string[]) =>
      set((state) => {
        if (!state.composition) return state;
        const trackMap = new Map(state.composition.tracks.map((t) => [t.id, t]));
        const reordered = trackIds
          .map((id) => trackMap.get(id))
          .filter((t): t is Track => t !== undefined);
        return {
          composition: {
            ...state.composition,
            tracks: reordered,
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    updateTrack: (
      trackId: string,
      updates: Partial<Pick<Track, 'name' | 'volume' | 'pan' | 'muted' | 'solo'>>
    ) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) =>
              track.id === trackId ? { ...track, ...updates } : track
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    setTrackVolume: (trackId: string, volume: number) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) =>
              track.id === trackId
                ? { ...track, volume: Math.max(0, Math.min(1, volume)) }
                : track
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    setTrackPan: (trackId: string, pan: number) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) =>
              track.id === trackId
                ? { ...track, pan: Math.max(-1, Math.min(1, pan)) }
                : track
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    setTrackMuted: (trackId: string, muted: boolean) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) =>
              track.id === trackId ? { ...track, muted } : track
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    setTrackSolo: (trackId: string, solo: boolean) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) =>
              track.id === trackId ? { ...track, solo } : track
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    setTrackView: (trackId: string, viewMode: ViewMode) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) =>
              track.id === trackId ? { ...track, viewMode } : track
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),
  };
}
