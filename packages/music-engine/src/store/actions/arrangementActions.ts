import type { ArrangementBlock, Arrangement } from 'types';
import type { CompositionState } from '../compositionStore';

/**
 * Creates arrangement management actions.
 */
export function createArrangementActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  get: () => CompositionState
) {
  return {
    addArrangementBlock: (sectionId: string, positionBeats: number) => {
      const id = crypto.randomUUID();
      const block: ArrangementBlock = {
        id,
        sectionId,
        positionBeats,
      };

      set((state) => {
        if (!state.composition) return state;
        const currentArrangement = state.composition.arrangement || { blocks: [] };
        return {
          composition: {
            ...state.composition,
            arrangement: {
              ...currentArrangement,
              blocks: [...currentArrangement.blocks, block].sort(
                (a, b) => a.positionBeats - b.positionBeats
              ),
            },
            updatedAt: new Date().toISOString(),
          },
        };
      });
      return id;
    },

    moveArrangementBlock: (id: string, newPositionBeats: number) =>
      set((state) => {
        if (!state.composition || !state.composition.arrangement) return state;
        return {
          composition: {
            ...state.composition,
            arrangement: {
              ...state.composition.arrangement,
              blocks: state.composition.arrangement.blocks
                .map((b) => (b.id === id ? { ...b, positionBeats: newPositionBeats } : b))
                .sort((a, b) => a.positionBeats - b.positionBeats),
            },
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    updateArrangementBlock: (id: string, updates: Partial<Omit<ArrangementBlock, 'id'>>) =>
      set((state) => {
        if (!state.composition || !state.composition.arrangement) return state;
        return {
          composition: {
            ...state.composition,
            arrangement: {
              ...state.composition.arrangement,
              blocks: state.composition.arrangement.blocks.map((b) =>
                b.id === id ? { ...b, ...updates } : b
              ),
            },
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    deleteArrangementBlock: (id: string) =>
      set((state) => {
        if (!state.composition || !state.composition.arrangement) return state;
        return {
          composition: {
            ...state.composition,
            arrangement: {
              ...state.composition.arrangement,
              blocks: state.composition.arrangement.blocks.filter((b) => b.id !== id),
            },
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    setLoopRegion: (start: number | undefined, end: number | undefined) =>
      set((state) => {
        if (!state.composition) return state;
        const currentArrangement = state.composition.arrangement || { blocks: [] };
        return {
          composition: {
            ...state.composition,
            arrangement: {
              ...currentArrangement,
              loopStart: start,
              loopEnd: end,
            },
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    getArrangement: (): Arrangement => get().composition?.arrangement || { blocks: [] },
  };
}
