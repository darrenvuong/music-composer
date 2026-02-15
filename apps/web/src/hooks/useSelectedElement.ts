import { useCallback } from 'react';
import type { Composition, MeasureElement, NoteElement, ArticulationType, Dynamic } from 'types';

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
      const stave = track.staves?.[0];
      const measures = stave?.voices[0]?.measures ?? track.parts[0]?.voices[0]?.measures ?? [];
      for (const measure of measures) {
        for (const element of measure.elements) {
          if (element.id === selectedElementId) {
            return element;
          }
          // Check inside tuplets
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
    return null;
  }, [selectedElementId, composition]);

  // Get current articulations of selected element
  const getArticulations = useCallback((): ArticulationType[] => {
    if (!selectedElementId || !composition) return [];

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.id === selectedElementId && 'articulations' in element) {
          return element.articulations ?? [];
        }
        // Check inside tuplets
        if (element.type === 'tuplet') {
          const tuplet = element as { type: 'tuplet'; elements: NoteElement[] };
          for (const te of tuplet.elements) {
            if (te.id === selectedElementId && 'articulations' in te) {
              return te.articulations ?? [];
            }
          }
        }
      }
    }
    return [];
  }, [selectedElementId, composition]);

  // Get current dynamic of selected element
  const getDynamic = useCallback((): Dynamic | null => {
    if (!selectedElementId || !composition) return null;

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.id === selectedElementId && 'dynamic' in element) {
          return element.dynamic ?? null;
        }
        // Check inside tuplets
        if (element.type === 'tuplet') {
          const tuplet = element as { type: 'tuplet'; elements: NoteElement[] };
          for (const te of tuplet.elements) {
            if (te.id === selectedElementId && 'dynamic' in te) {
              return te.dynamic ?? null;
            }
          }
        }
      }
    }
    return null;
  }, [selectedElementId, composition]);

  return { findSelectedElement, getArticulations, getDynamic };
}
