import type { Composition, Measure, MeasureElement } from 'types';

/**
 * Helper to update a specific measure in the composition.
 * Encapsulates the deeply nested immutable update pattern.
 */
export function updateMeasureInComposition(
  composition: Composition,
  trackId: string,
  staveId: string,
  voiceId: string,
  measureId: string,
  updater: (measure: Measure) => Measure
): Composition {
  return {
    ...composition,
    tracks: composition.tracks.map((track) => {
      if (track.id !== trackId) return track;
      return {
        ...track,
        staves: track.staves.map((stave) =>
          stave.id === staveId
            ? {
                ...stave,
                voices: stave.voices.map((voice) =>
                  voice.id === voiceId
                    ? {
                        ...voice,
                        measures: voice.measures.map((measure) =>
                          measure.id === measureId ? updater(measure) : measure
                        ),
                      }
                    : voice
                ),
              }
            : stave
        ),
      };
    }),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Add a note/rest/chord/tuplet to a measure.
 */
export function addElementToMeasure(
  composition: Composition,
  trackId: string,
  staveId: string,
  voiceId: string,
  measureId: string,
  element: MeasureElement
): Composition {
  return updateMeasureInComposition(
    composition,
    trackId,
    staveId,
    voiceId,
    measureId,
    (measure) => ({
      ...measure,
      elements: [...measure.elements, element],
    })
  );
}

/**
 * Remove an element from a measure by ID.
 */
export function removeElementFromMeasure(
  composition: Composition,
  trackId: string,
  staveId: string,
  voiceId: string,
  measureId: string,
  elementId: string
): Composition {
  return updateMeasureInComposition(
    composition,
    trackId,
    staveId,
    voiceId,
    measureId,
    (measure) => ({
      ...measure,
      elements: measure.elements.filter((el) => el.id !== elementId),
    })
  );
}

/**
 * Update a specific element in a measure.
 */
export function updateElementInMeasure(
  composition: Composition,
  trackId: string,
  staveId: string,
  voiceId: string,
  measureId: string,
  elementId: string,
  updater: (element: MeasureElement) => MeasureElement
): Composition {
  return updateMeasureInComposition(
    composition,
    trackId,
    staveId,
    voiceId,
    measureId,
    (measure) => ({
      ...measure,
      elements: measure.elements.map((el) => (el.id === elementId ? updater(el) : el)),
    })
  );
}
