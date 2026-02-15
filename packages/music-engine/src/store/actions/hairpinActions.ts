import type { HairpinEvent } from 'types';
import type { CompositionState } from '../compositionStore';

/**
 * Creates hairpin event actions.
 */
export function createHairpinActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  _get: () => CompositionState
) {
  return {
    addHairpinEvent: (hairpin: HairpinEvent) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            hairpinEvents: [...(state.composition.hairpinEvents ?? []), hairpin],
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    removeHairpinEvent: (startBeat: number, endBeat: number) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            hairpinEvents: (state.composition.hairpinEvents ?? []).filter(
              (h) => h.startBeat !== startBeat || h.endBeat !== endBeat
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),
  };
}
