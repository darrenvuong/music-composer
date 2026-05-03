import type { Composition, MeasureElement, NoteElement } from 'types';

/**
 * Count individual note attacks across every track and stave.
 * Excludes rests and tieEnd notes (the latter extend a previous note instead
 * of producing a new attack). A chord contributes one attack per pitch.
 */
export function countCompositionNotes(composition: Composition | null): number {
  if (!composition) return 0;
  let count = 0;

  const countElement = (el: NoteElement) => {
    if (el.type === 'rest') return;
    if (el.type === 'chord') {
      count += el.notes.length;
    } else if (el.type === 'note') {
      if (!el.tieEnd) count += 1;
    }
  };

  const countMeasures = (measures: { elements: MeasureElement[] }[]) => {
    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.type === 'tuplet') {
          for (const te of element.elements) countElement(te);
        } else {
          countElement(element as NoteElement);
        }
      }
    }
  };

  for (const track of composition.tracks) {
    if (track.staves && track.staves.length > 0) {
      for (const stave of track.staves) {
        countMeasures(stave.voices?.[0]?.measures ?? []);
      }
    } else if (track.parts && track.parts.length > 0) {
      for (const part of track.parts) {
        countMeasures(part.voices?.[0]?.measures ?? []);
      }
    }
  }

  return count;
}
