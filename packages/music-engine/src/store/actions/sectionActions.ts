import type { Section } from 'types';
import type { CompositionState } from '../compositionStore';

/**
 * Creates section management actions.
 */
export function createSectionActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  get: () => CompositionState
) {
  return {
    addSection: (name: string, startMeasure: number, lengthMeasures: number, color = '#4a9eff') => {
      const id = crypto.randomUUID();
      const section: Section = {
        id,
        name,
        color,
        startMeasure,
        lengthMeasures,
      };
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            sections: [...(state.composition.sections || []), section],
            updatedAt: new Date().toISOString(),
          },
        };
      });
      return id;
    },

    updateSection: (id: string, updates: Partial<Omit<Section, 'id'>>) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            sections: (state.composition.sections || []).map((s) =>
              s.id === id ? { ...s, ...updates } : s
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    deleteSection: (id: string) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            sections: (state.composition.sections || []).filter((s) => s.id !== id),
            // Also remove any arrangement blocks referencing this section
            arrangement: state.composition.arrangement
              ? {
                  ...state.composition.arrangement,
                  blocks: state.composition.arrangement.blocks.filter(
                    (b) => b.sectionId !== id
                  ),
                }
              : undefined,
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    getSections: () => get().composition?.sections || [],
  };
}
