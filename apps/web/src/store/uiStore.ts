import { create } from 'zustand';

/**
 * UI visibility state for the web app.
 * Controls which pickers, panels, and modals are visible.
 *
 * Moved from music-engine to the web app because these are
 * app-specific UI concerns (editing panel, creative panel, debug panel, etc.).
 */
export interface UIState {
  // Picker visibility
  showTimeSigPicker: boolean;
  showKeySigPicker: boolean;

  // Panel visibility
  showDebugPanel: boolean;
  showCreativePanel: boolean;
  showEditingPanel: boolean;

  // Modal visibility
  showHummingReview: boolean;

  // Actions
  setShowTimeSigPicker: (show: boolean) => void;
  setShowKeySigPicker: (show: boolean) => void;
  setShowDebugPanel: (show: boolean) => void;
  setShowCreativePanel: (show: boolean) => void;
  setShowEditingPanel: (show: boolean) => void;
  setShowHummingReview: (show: boolean) => void;

  // Toggle helpers
  toggleTimeSigPicker: () => void;
  toggleKeySigPicker: () => void;
  toggleDebugPanel: () => void;
  toggleCreativePanel: () => void;
  toggleEditingPanel: () => void;

  // Close all pickers/modals
  closeAllPickers: () => void;

  // Reset to defaults
  reset: () => void;
}

const initialState = {
  showTimeSigPicker: false,
  showKeySigPicker: false,
  showDebugPanel: false,
  showCreativePanel: false,
  showEditingPanel: false,
  showHummingReview: false,
};

/**
 * Store for UI visibility state.
 * Centralizes modal/picker/panel visibility for consistent UX.
 */
export const useUIStore = create<UIState>((set) => ({
  ...initialState,

  setShowTimeSigPicker: (show) => set({ showTimeSigPicker: show }),
  setShowKeySigPicker: (show) => set({ showKeySigPicker: show }),
  setShowDebugPanel: (show) => set({ showDebugPanel: show }),
  setShowCreativePanel: (show) => set({ showCreativePanel: show }),
  setShowEditingPanel: (show) => set({ showEditingPanel: show }),
  setShowHummingReview: (show) => set({ showHummingReview: show }),

  toggleTimeSigPicker: () => set((state) => ({
    showTimeSigPicker: !state.showTimeSigPicker,
    showKeySigPicker: false, // Close other picker
  })),

  toggleKeySigPicker: () => set((state) => ({
    showKeySigPicker: !state.showKeySigPicker,
    showTimeSigPicker: false, // Close other picker
  })),

  toggleDebugPanel: () => set((state) => ({ showDebugPanel: !state.showDebugPanel })),

  toggleCreativePanel: () => set((state) => ({ showCreativePanel: !state.showCreativePanel })),

  toggleEditingPanel: () => set((state) => ({ showEditingPanel: !state.showEditingPanel })),

  closeAllPickers: () => set({
    showTimeSigPicker: false,
    showKeySigPicker: false,
  }),

  reset: () => set(initialState),
}));

// Convenience selectors
export const useShowTimeSigPicker = () => useUIStore((state) => state.showTimeSigPicker);
export const useShowKeySigPicker = () => useUIStore((state) => state.showKeySigPicker);
export const useShowDebugPanel = () => useUIStore((state) => state.showDebugPanel);
export const useShowCreativePanel = () => useUIStore((state) => state.showCreativePanel);
export const useShowEditingPanel = () => useUIStore((state) => state.showEditingPanel);
export const useShowHummingReview = () => useUIStore((state) => state.showHummingReview);
