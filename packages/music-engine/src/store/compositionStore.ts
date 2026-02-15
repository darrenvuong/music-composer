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
import { createMetadataActions } from './metadataActions';
import { createCompositionActions } from './compositionActions';
import { createTrackActions } from './trackActions';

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
 *
 * Actions are organized into separate files for maintainability:
 * - metadataActions.ts: title, tempo, time/key signature
 * - compositionActions.ts: element CRUD, measures, hairpins, sections, arrangements
 * - trackActions.ts: track add/remove/reorder, volume/pan/mute/solo, view mode
 */
export const useCompositionStore = create<CompositionState>()(
  temporal(
    persist(
      (set, get) => ({
        // State
        composition: null,
        isHydrated: false,

        // Persistence & hydration actions
        setComposition: (composition) => set({ composition }),
        setHydrated: (hydrated) => set({ isHydrated: hydrated }),

        // Spread in organized action groups
        ...createMetadataActions(set, get),
        ...createCompositionActions(set, get),
        ...createTrackActions(set, get),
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
