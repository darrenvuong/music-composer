import { useEffect, useRef } from 'react';
import { useCompositionStore } from '../store/compositionStore';

const AUTOSAVE_DELAY_MS = 1000; // 1 second debounce

export interface AutosaveCallbacks {
  onSaving?: () => void;
  onSaved?: () => void;
  onError?: (error: Error) => void;
}

/**
 * Hook to provide autosave feedback timing.
 * The actual persistence is handled by Zustand's persist middleware.
 * This hook provides callbacks for UI feedback (showing "Saving..." indicators).
 */
export function useAutosave(callbacks?: AutosaveCallbacks) {
  const composition = useCompositionStore((state) => state.composition);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!composition) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout for autosave notification
    timeoutRef.current = setTimeout(() => {
      try {
        // Persist middleware handles actual save
        // This hook just provides feedback timing
        callbacks?.onSaving?.();

        // Small delay to simulate save completion
        setTimeout(() => {
          callbacks?.onSaved?.();
        }, 100);
      } catch (error) {
        callbacks?.onError?.(error as Error);
      }
    }, AUTOSAVE_DELAY_MS);

    // Cleanup on unmount
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [composition, callbacks]);
}
