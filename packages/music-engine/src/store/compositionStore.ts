import { create } from 'zustand';
import { temporal } from 'zundo';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  Composition,
  MeasureElement,
  TimeSignature,
  KeySignature,
  Track,
  Measure,
  HairpinEvent,
  Section,
  ArrangementBlock,
  Arrangement,
  ViewMode,
} from 'types';
import { storage } from './storage';
import { addElementToMeasure, removeElementFromMeasure, updateElementInMeasure } from './updateHelpers';
import { createTrack } from '../factories';

export interface CompositionState {
  // State
  composition: Composition | null;
  isHydrated: boolean;

  // Actions
  setComposition: (composition: Composition | null) => void;
  updateTitle: (title: string) => void;
  updateTempo: (tempo: number) => void;
  updateTimeSignature: (timeSignature: TimeSignature) => void;
  updateKeySignature: (keySignature: KeySignature) => void;

  // Element actions (notes, rests, chords)
  addElement: (
    trackId: string,
    partId: string,
    voiceId: string,
    measureId: string,
    element: MeasureElement
  ) => void;
  updateElement: (
    trackId: string,
    partId: string,
    voiceId: string,
    measureId: string,
    elementId: string,
    updater: (element: MeasureElement) => MeasureElement
  ) => void;
  removeElement: (
    trackId: string,
    partId: string,
    voiceId: string,
    measureId: string,
    elementId: string
  ) => void;

  // Measure actions
  addMeasure: (trackId: string, partId: string, voiceId: string, measure: Measure) => void;
  removeMeasure: (trackId: string, partId: string, voiceId: string, measureId: string) => void;

  // Track actions
  addTrack: (track: Track) => void;
  removeTrack: (trackId: string) => void;

  // Multi-track actions
  addTrackWithInstrument: (instrumentId: string, name?: string) => string;
  reorderTracks: (trackIds: string[]) => void;
  updateTrack: (
    trackId: string,
    updates: Partial<Pick<Track, 'name' | 'volume' | 'pan' | 'muted' | 'solo'>>
  ) => void;

  // Convenience playback control actions
  setTrackVolume: (trackId: string, volume: number) => void;
  setTrackPan: (trackId: string, pan: number) => void;
  setTrackMuted: (trackId: string, muted: boolean) => void;
  setTrackSolo: (trackId: string, solo: boolean) => void;

  // View mode action
  setTrackView: (trackId: string, viewMode: ViewMode) => void;

  // Hairpin actions
  addHairpinEvent: (hairpin: HairpinEvent) => void;
  removeHairpinEvent: (startBeat: number, endBeat: number) => void;

  // Section management
  addSection: (name: string, startMeasure: number, lengthMeasures: number, color?: string) => string;
  updateSection: (id: string, updates: Partial<Omit<Section, 'id'>>) => void;
  deleteSection: (id: string) => void;
  getSections: () => Section[];

  // Arrangement management
  addArrangementBlock: (sectionId: string, positionBeats: number) => string;
  moveArrangementBlock: (id: string, newPositionBeats: number) => void;
  updateArrangementBlock: (id: string, updates: Partial<Omit<ArrangementBlock, 'id'>>) => void;
  deleteArrangementBlock: (id: string) => void;
  setLoopRegion: (start: number | undefined, end: number | undefined) => void;
  getArrangement: () => Arrangement;

  // Hydration
  setHydrated: (hydrated: boolean) => void;
}

/**
 * Create store with temporal (undo/redo) and persist middleware.
 * Order matters: temporal wraps persist wraps state.
 */
export const useCompositionStore = create<CompositionState>()(
  temporal(
    persist(
      (set, get) => ({
        composition: null,
        isHydrated: false,

        setComposition: (composition) => set({ composition }),

        updateTitle: (title) =>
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

        updateTempo: (tempo) =>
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

        updateTimeSignature: (timeSignature) =>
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

        updateKeySignature: (keySignature) =>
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

        addElement: (trackId, partId, voiceId, measureId, element) =>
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

        updateElement: (trackId, partId, voiceId, measureId, elementId, updater) =>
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

        removeElement: (trackId, partId, voiceId, measureId, elementId) =>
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

        addMeasure: (trackId, partId, voiceId, measure) =>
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

        removeMeasure: (trackId, partId, voiceId, measureId) =>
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

        addTrack: (track) =>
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

        removeTrack: (trackId) =>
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

        addTrackWithInstrument: (instrumentId, name) => {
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

        reorderTracks: (trackIds) =>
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

        updateTrack: (trackId, updates) =>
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

        setTrackVolume: (trackId, volume) =>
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

        setTrackPan: (trackId, pan) =>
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

        setTrackMuted: (trackId, muted) =>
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

        setTrackSolo: (trackId, solo) =>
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

        setTrackView: (trackId, viewMode) =>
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

        addHairpinEvent: (hairpin) =>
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

        removeHairpinEvent: (startBeat, endBeat) =>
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
        addSection: (name, startMeasure, lengthMeasures, color = '#4a9eff') => {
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

        updateSection: (id, updates) =>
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

        deleteSection: (id) =>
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
        addArrangementBlock: (sectionId, positionBeats) => {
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

        moveArrangementBlock: (id, newPositionBeats) =>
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

        updateArrangementBlock: (id, updates) =>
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

        deleteArrangementBlock: (id) =>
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

        setLoopRegion: (start, end) =>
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

        getArrangement: () => get().composition?.arrangement || { blocks: [] },

        setHydrated: (hydrated) => set({ isHydrated: hydrated }),
      }),
      {
        name: 'composition-storage',
        storage: createJSONStorage(() => storage),
        // Don't persist isHydrated flag
        partialize: (state) => ({ composition: state.composition }),
        onRehydrateStorage: () => (state) => {
          // Mark as hydrated when rehydration completes
          state?.setHydrated(true);
        },
      }
    ),
    {
      // Zundo temporal options
      limit: 100, // Keep last 100 actions (per 02-CONTEXT.md)
      equality: (a, b) => a === b, // Reference equality for performance
    }
  )
);

// Export undo/redo helpers
export const undo = () => useCompositionStore.temporal.getState().undo();
export const redo = () => useCompositionStore.temporal.getState().redo();
export const clearHistory = () => useCompositionStore.temporal.getState().clear();

// Clear persisted storage (useful for resetting corrupted state)
export const clearPersistedStorage = async () => {
  await storage.removeItem('composition-storage');
  useCompositionStore.setState({ composition: null, isHydrated: false });
  clearHistory();
};

// Hook to check if undo/redo is available
export const useCanUndo = () => {
  const pastStates = useCompositionStore.temporal.getState().pastStates;
  return pastStates.length > 0;
};
export const useCanRedo = () => {
  const futureStates = useCompositionStore.temporal.getState().futureStates;
  return futureStates.length > 0;
};
