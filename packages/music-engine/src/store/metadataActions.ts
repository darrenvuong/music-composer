import type { TimeSignature, KeySignature } from 'types';
import type { CompositionState } from './compositionStore';

/**
 * Creates metadata-related actions for the composition store.
 * Handles title, tempo, time signature, and key signature updates.
 */
export function createMetadataActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  _get: () => CompositionState
) {
  return {
    updateTitle: (title: string) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            title,
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    updateTempo: (tempo: number) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tempo,
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    updateTimeSignature: (timeSignature: TimeSignature) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            timeSignature,
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    updateKeySignature: (keySignature: KeySignature) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            keySignature,
            updatedAt: new Date().toISOString(),
          },
        };
      }),
  };
}
