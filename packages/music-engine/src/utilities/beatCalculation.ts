/**
 * Beat position calculation utilities.
 * Pure functions for calculating element positions in beats.
 * Extracted from NotationEditor.tsx for testability and reuse.
 */
import type { Composition, MeasureElement, NoteElement, Tuplet } from 'types';

/**
 * Get the beat position of an element within the composition.
 *
 * This function calculates the absolute beat position (from composition start)
 * for any note, rest, or chord element, including elements inside tuplets.
 *
 * @param composition - The composition to search in
 * @param elementId - The ID of the element to find
 * @returns The beat position (0-indexed from composition start), or null if not found
 *
 * @example
 * ```ts
 * // Get beat position of selected element
 * const beat = getElementBeatPosition(composition, 'note-123');
 * if (beat !== null) {
 *   // Use beat position for playback cursor, etc.
 * }
 * ```
 */
export function getElementBeatPosition(
  composition: Composition,
  elementId: string
): number | null {
  // Handle null/undefined composition
  if (!composition) return null;

  // Get measures from first track/part/voice (standard data path)
  const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
  if (measures.length === 0) return null;

  // Get beats per measure from time signature
  // In time signature X/Y, Y is the denominator (which note value gets one beat)
  // Beat count = duration.numerator / duration.denominator * (denominator from time sig)
  // This normalizes to "beats" where one beat = one unit of the denominator note value
  const timeSignatureDenominator = composition.timeSignature.denominator;

  let currentBeat = 0;

  for (const measure of measures) {
    for (const element of measure.elements) {
      // Check if this element is the one we're looking for
      if (element.id === elementId) {
        // If element has startBeat from MIDI import, use it
        if ('startBeat' in element && element.startBeat !== undefined) {
          return element.startBeat;
        }
        return currentBeat;
      }

      // Check inside tuplets for matching elementId
      if (element.type === 'tuplet') {
        const tuplet = element as Tuplet;
        const result = searchTupletForElement(
          tuplet,
          elementId,
          currentBeat,
          timeSignatureDenominator
        );
        if (result !== null) {
          return result;
        }
        // Advance by tuplet's total actual duration
        currentBeat += calculateTupletDuration(tuplet, timeSignatureDenominator);
      } else {
        // Regular element - advance by its duration
        currentBeat += calculateElementDuration(element as NoteElement, timeSignatureDenominator);
      }
    }
  }

  // Element not found
  return null;
}

/**
 * Search within a tuplet for an element and return its beat position.
 *
 * @param tuplet - The tuplet to search in
 * @param elementId - The element ID to find
 * @param startBeat - The beat position where the tuplet starts
 * @param timeSignatureDenominator - The time signature denominator
 * @returns The beat position if found, null otherwise
 */
function searchTupletForElement(
  tuplet: Tuplet,
  elementId: string,
  startBeat: number,
  timeSignatureDenominator: number
): number | null {
  let tupletBeatOffset = 0;

  for (const element of tuplet.elements) {
    if (element.id === elementId) {
      // If element has startBeat from MIDI import, use it
      if ('startBeat' in element && element.startBeat !== undefined) {
        return element.startBeat;
      }
      return startBeat + tupletBeatOffset;
    }

    // Calculate actual duration for this tuplet element
    const writtenDuration = calculateElementDuration(element, timeSignatureDenominator);
    const actualDuration = writtenDuration * (tuplet.ratio.normal / tuplet.ratio.actual);
    tupletBeatOffset += actualDuration;
  }

  return null;
}

/**
 * Calculate the duration of a note element in beats.
 *
 * @param element - The note element (Note, Rest, or Chord)
 * @param timeSignatureDenominator - The time signature denominator
 * @returns Duration in beats
 */
function calculateElementDuration(
  element: NoteElement | MeasureElement,
  timeSignatureDenominator: number
): number {
  // Get duration, defaulting to quarter note if missing
  const duration = 'duration' in element
    ? element.duration
    : { numerator: 1, denominator: 4 };

  // Convert duration fraction to beats
  // duration.numerator/duration.denominator gives the note value as a fraction of a whole note
  // Multiply by timeSignatureDenominator to convert to beats
  // E.g., quarter note (1/4) in 4/4 time: (1/4) * 4 = 1 beat
  // E.g., eighth note (1/8) in 4/4 time: (1/8) * 4 = 0.5 beats
  // E.g., eighth note (1/8) in 6/8 time: (1/8) * 8 = 1 beat
  return (duration.numerator / duration.denominator) * timeSignatureDenominator;
}

/**
 * Calculate the total actual duration of a tuplet in beats.
 *
 * @param tuplet - The tuplet
 * @param timeSignatureDenominator - The time signature denominator
 * @returns Total duration in beats
 */
function calculateTupletDuration(
  tuplet: Tuplet,
  timeSignatureDenominator: number
): number {
  // Sum up all written durations
  const totalWrittenDuration = tuplet.elements.reduce(
    (sum, element) => sum + calculateElementDuration(element, timeSignatureDenominator),
    0
  );

  // Apply tuplet ratio to get actual duration
  // E.g., triplet (3:2) - 3 notes in time of 2, so multiply by 2/3
  return totalWrittenDuration * (tuplet.ratio.normal / tuplet.ratio.actual);
}
