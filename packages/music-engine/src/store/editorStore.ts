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

  // Actions
  setSelectedDuration: (duration: Duration) => void;
  setIsRestMode: (isRest: boolean) => void;
  toggleRestMode: () => void;
  setIsDotted: (isDotted: boolean) => void;
  toggleDotted: () => void;
  setChordType: (chordType: ChordType) => void;
  setSelectedElementId: (id: string | null) => void;

  // Reset to defaults
  reset: () => void;
}

const initialState = {
  selectedDuration: DEFAULT_DURATION,
  isRestMode: false,
  isDotted: false,
  chordType: 'none' as ChordType,
  selectedElementId: null,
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

  reset: () => set(initialState),
}));

// Convenience selectors
export const useSelectedDuration = () => useEditorStore((state) => state.selectedDuration);
export const useIsRestMode = () => useEditorStore((state) => state.isRestMode);
export const useIsDotted = () => useEditorStore((state) => state.isDotted);
export const useChordType = () => useEditorStore((state) => state.chordType);
export const useSelectedElementId = () => useEditorStore((state) => state.selectedElementId);
