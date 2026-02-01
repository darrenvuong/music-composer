import { create } from 'zustand';
import type { Duration } from 'types';
import { ChordType, DEFAULT_DURATION } from '../constants';

/**
 * Editor state shared between web and mobile apps.
 * Contains the current editing mode settings.
 */
export interface EditorState {
  // Note input settings
  selectedDuration: Duration;
  isRestMode: boolean;
  isDotted: boolean;
  chordType: ChordType;

  // Selection
  selectedElementId: string | null;

  // Track selection (for multi-track editing)
  selectedTrackId: string | null;
  selectedStaveIndex: number;
  selectedVoiceIndex: number;

  // Actions
  setSelectedDuration: (duration: Duration) => void;
  setIsRestMode: (isRest: boolean) => void;
  toggleRestMode: () => void;
  setIsDotted: (isDotted: boolean) => void;
  toggleDotted: () => void;
  setChordType: (chordType: ChordType) => void;
  setSelectedElementId: (id: string | null) => void;

  // Track selection actions
  setSelectedTrack: (trackId: string | null) => void;
  setSelectedStave: (staveIndex: number) => void;
  setSelectedVoice: (voiceIndex: number) => void;
  setEditingContext: (trackId: string, staveIndex: number, voiceIndex: number) => void;

  // Reset to defaults
  reset: () => void;
}

const initialState = {
  selectedDuration: DEFAULT_DURATION,
  isRestMode: false,
  isDotted: false,
  chordType: 'none' as ChordType,
  selectedElementId: null as string | null,
  selectedTrackId: null as string | null,
  selectedStaveIndex: 0,
  selectedVoiceIndex: 0,
};

/**
 * Store for editor state.
 * Shared between web and mobile for consistent editing experience.
 */
export const useEditorStore = create<EditorState>((set) => ({
  ...initialState,

  setSelectedDuration: (duration) => set({ selectedDuration: duration }),

  setIsRestMode: (isRest) => set({ isRestMode: isRest }),

  toggleRestMode: () => set((state) => ({ isRestMode: !state.isRestMode })),

  setIsDotted: (isDotted) => set({ isDotted }),

  toggleDotted: () => set((state) => ({ isDotted: !state.isDotted })),

  setChordType: (chordType) => set({ chordType }),

  setSelectedElementId: (id) => set({ selectedElementId: id }),

  // Track selection actions
  // Reset staveIndex to 0 when changing tracks (different tracks may have different stave counts)
  setSelectedTrack: (trackId) => set((state) => ({
    selectedTrackId: trackId,
    // Reset stave index when switching to a different track
    selectedStaveIndex: trackId !== state.selectedTrackId ? 0 : state.selectedStaveIndex,
  })),

  setSelectedStave: (staveIndex) => set({ selectedStaveIndex: staveIndex }),

  setSelectedVoice: (voiceIndex) => set({ selectedVoiceIndex: voiceIndex }),

  setEditingContext: (trackId, staveIndex, voiceIndex) =>
    set({
      selectedTrackId: trackId,
      selectedStaveIndex: staveIndex,
      selectedVoiceIndex: voiceIndex,
    }),

  reset: () => set(initialState),
}));

// Convenience selectors
export const useSelectedDuration = () => useEditorStore((state) => state.selectedDuration);
export const useIsRestMode = () => useEditorStore((state) => state.isRestMode);
export const useIsDotted = () => useEditorStore((state) => state.isDotted);
export const useChordType = () => useEditorStore((state) => state.chordType);
export const useSelectedElementId = () => useEditorStore((state) => state.selectedElementId);

// Track selection selectors
export const useSelectedTrackId = () => useEditorStore((state) => state.selectedTrackId);
export const useSelectedStaveIndex = () => useEditorStore((state) => state.selectedStaveIndex);
export const useSelectedVoiceIndex = () => useEditorStore((state) => state.selectedVoiceIndex);
