/**
 * Hook providing composition manipulation actions.
 * Facade that combines useScheduledNotes and useElementOperations
 * for a unified API.
 *
 * Pure business logic (articulation effects, hairpin interpolation, tempo mapping,
 * editing target resolution) lives in ../compositionUtils.ts for testability
 * and reuse in non-React contexts.
 */
import { useCallback } from 'react';
import { useCompositionStore } from '../store';
import { useScheduledNotes } from './useScheduledNotes';
import { useElementOperations } from './useElementOperations';
import type {
  PedalEvent,
  VolumeEvent,
  HairpinEvent,
} from 'types';

/**
 * Hook providing composition manipulation actions.
 */
export function useCompositionActions() {
  const composition = useCompositionStore((state) => state.composition);
  const { getScheduledNotes } = useScheduledNotes();
  const { appendElement, updateElementById, deleteElementById } = useElementOperations();

  /**
   * Get pedal events from the composition.
   */
  const getPedalEvents = useCallback((): PedalEvent[] => {
    return composition?.pedalEvents ?? [];
  }, [composition]);

  /**
   * Get volume/expression events from the composition.
   */
  const getVolumeEvents = useCallback((): VolumeEvent[] => {
    return composition?.volumeEvents ?? [];
  }, [composition]);

  /**
   * Get hairpin events from the composition.
   */
  const getHairpinEvents = useCallback((): HairpinEvent[] => {
    return composition?.hairpinEvents ?? [];
  }, [composition]);

  return {
    composition,
    appendElement,
    getScheduledNotes,
    getPedalEvents,
    getVolumeEvents,
    getHairpinEvents,
    updateElementById,
    deleteElementById,
  };
}
