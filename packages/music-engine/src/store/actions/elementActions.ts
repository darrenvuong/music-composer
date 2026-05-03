import type { MeasureElement } from 'types';
import type { CompositionState } from '../compositionStore';
import { addElementToMeasure, removeElementFromMeasure, updateElementInMeasure } from '../updateStrategies';

/**
 * Creates element CRUD actions (notes, rests, chords).
 */
export function createElementActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  _get: () => CompositionState
) {
  return {
    addElement: (
      trackId: string,
      staveId: string,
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
            staveId,
            voiceId,
            measureId,
            element
          ),
        };
      }),

    updateElement: (
      trackId: string,
      staveId: string,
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
            staveId,
            voiceId,
            measureId,
            elementId,
            updater
          ),
        };
      }),

    removeElement: (
      trackId: string,
      staveId: string,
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
            staveId,
            voiceId,
            measureId,
            elementId
          ),
        };
      }),
  };
}
