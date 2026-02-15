import type {
  MeasureElement,
  Measure,
  HairpinEvent,
  Section,
  ArrangementBlock,
  Arrangement,
} from 'types';
import type { CompositionState } from './compositionStore';
import { addElementToMeasure, removeElementFromMeasure, updateElementInMeasure } from './updateHelpers';

/**
 * Creates composition data mutation actions for the composition store.
 * Handles element CRUD, measure operations, hairpin events,
 * section management, and arrangement management.
 */
export function createCompositionActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  get: () => CompositionState
) {
  return {
    // Element actions (notes, rests, chords)
    addElement: (
      trackId: string,
      partId: string,
      voiceId: string,
      measureId: string,
      element: MeasureElement
    ) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: addElementToMeasure(
            state.composition,
            trackId,
            partId,
            voiceId,
            measureId,
            element
          ),
        };
      }),

    updateElement: (
      trackId: string,
      partId: string,
      voiceId: string,
      measureId: string,
      elementId: string,
      updater: (element: MeasureElement) => MeasureElement
    ) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: updateElementInMeasure(
            state.composition,
            trackId,
            partId,
            voiceId,
            measureId,
            elementId,
            updater
          ),
        };
      }),

    removeElement: (
      trackId: string,
      partId: string,
      voiceId: string,
      measureId: string,
      elementId: string
    ) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: removeElementFromMeasure(
            state.composition,
            trackId,
            partId,
            voiceId,
            measureId,
            elementId
          ),
        };
      }),

    // Measure actions
    addMeasure: (trackId: string, partId: string, voiceId: string, measure: Measure) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) => {
              if (track.id !== trackId) return track;

              // Try staves first - check if partId matches a stave ID
              const staveMatch = track.staves?.find((s) => s.id === partId);
              if (staveMatch) {
                return {
                  ...track,
                  staves: track.staves!.map((stave) =>
                    stave.id === partId
                      ? {
                          ...stave,
                          voices: stave.voices.map((voice) =>
                            voice.id === voiceId
                              ? {
                                  ...voice,
                                  measures: [...voice.measures, measure],
                                }
                              : voice
                          ),
                        }
                      : stave
                  ),
                };
              }

              // Fall back to parts structure (legacy or explicit part ID)
              return {
                ...track,
                parts: track.parts.map((part) =>
                  part.id === partId
                    ? {
                        ...part,
                        voices: part.voices.map((voice) =>
                          voice.id === voiceId
                            ? {
                                ...voice,
                                measures: [...voice.measures, measure],
                              }
                            : voice
                        ),
                      }
                    : part
                ),
              };
            }),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    removeMeasure: (trackId: string, partId: string, voiceId: string, measureId: string) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) => {
              if (track.id !== trackId) return track;

              // Try staves first - check if partId matches a stave ID
              const staveMatch = track.staves?.find((s) => s.id === partId);
              if (staveMatch) {
                return {
                  ...track,
                  staves: track.staves!.map((stave) =>
                    stave.id === partId
                      ? {
                          ...stave,
                          voices: stave.voices.map((voice) =>
                            voice.id === voiceId
                              ? {
                                  ...voice,
                                  measures: voice.measures.filter((m) => m.id !== measureId),
                                }
                              : voice
                          ),
                        }
                      : stave
                  ),
                };
              }

              // Fall back to parts structure (legacy or explicit part ID)
              return {
                ...track,
                parts: track.parts.map((part) =>
                  part.id === partId
                    ? {
                        ...part,
                        voices: part.voices.map((voice) =>
                          voice.id === voiceId
                            ? {
                                ...voice,
                                measures: voice.measures.filter((m) => m.id !== measureId),
                              }
                            : voice
                        ),
                      }
                    : part
                ),
              };
            }),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    // Hairpin actions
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

    // Section management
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

    // Arrangement management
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
