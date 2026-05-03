import { useCallback } from 'react';
import type { Composition, MeasureElement, ArticulationType, Dynamic } from 'types';

/**
 * Provides methods to find and query properties of the currently selected element.
 * Consolidates 3 duplicate composition traversals into one reusable hook.
 */
export function useSelectedElement(
  selectedElementId: string | null,
  composition: Composition | null,
) {
  // Find selected element in composition (traverses all tracks, staves, measures, tuplets)
  const findSelectedElement = useCallback((): MeasureElement | null => {
    if (!selectedElementId || !composition) return null;

    for (const track of composition.tracks) {
      for (const stave of track.staves) {
        for (const voice of stave.voices) {
          for (const measure of voice.measures) {
            for (const element of measure.elements) {
              if (element.id === selectedElementId) {
                return element;
              }
              if (element.type === 'tuplet') {
                for (const te of element.elements) {
                  if (te.id === selectedElementId) {
                    return te;
                  }
                }
              }
            }
          }
        }
      }
    }
    return null;
  }, [selectedElementId, composition]);

  const getArticulations = useCallback((): ArticulationType[] => {
    const element = findSelectedElement();
    if (element && 'articulations' in element) {
      return element.articulations ?? [];
    }
    return [];
  }, [findSelectedElement]);

  const getDynamic = useCallback((): Dynamic | null => {
    const element = findSelectedElement();
    if (element && 'dynamic' in element) {
      return element.dynamic ?? null;
    }
    return null;
  }, [findSelectedElement]);

  return { findSelectedElement, getArticulations, getDynamic };
}
