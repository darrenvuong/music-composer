/**
 * Click detection for score interaction.
 */
import type { Pitch, NoteElement } from 'types';
import type { StaveInfo } from '../types/renderer';
import { linePositionToPitch, pitchToMidi } from 'music-engine';
import { LAYOUT } from './vexflowHelpers';
import type { StaveNote } from 'vexflow';

/**
 * Collected note info for hit testing.
 */
export interface CollectedNote {
  staveNote: StaveNote;
  element: NoteElement;
  globalBeat: number;
  rowIndex: number;
}

/**
 * Find which stave the click position is within.
 * When clickX is provided, also matches by measure X boundaries.
 * Returns the stave info including trackId, staveIndex, and measureIndex.
 */
export function findStaveAtPosition(clickY: number, staves: StaveInfo[], clickX?: number): StaveInfo | null {
  for (const stave of staves) {
    const topBound = stave.topLineY - stave.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    const bottomBound = stave.bottomLineY + stave.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    if (clickY >= topBound && clickY <= bottomBound) {
      // If X is provided and stave has X bounds, match by measure too
      if (clickX !== undefined && stave.startX !== undefined && stave.endX !== undefined) {
        if (clickX >= stave.startX && clickX <= stave.endX) {
          return stave;
        }
        continue; // Y matched but X didn't — check next stave entry (different measure)
      }
      return stave;
    }
  }
  return null;
}

/**
 * Find which note was clicked at the given position.
 */
export function findNoteAtPosition(
  clickX: number,
  clickY: number,
  notes: CollectedNote[]
): CollectedNote | null {
  for (const note of notes) {
    let bbox;
    try {
      bbox = note.staveNote.getBoundingBox();
    } catch (err) {
      console.warn(
        `[ClickDetector] getBoundingBox threw for note ${note.element.id}; skipping. ` +
          `This usually means the note hasn't finished rendering.`,
        err,
      );
      continue;
    }
    if (!bbox) continue;

    const padding = 5;
    if (
      clickX >= bbox.getX() - padding &&
      clickX <= bbox.getX() + bbox.getW() + padding &&
      clickY >= bbox.getY() - padding &&
      clickY <= bbox.getY() + bbox.getH() + padding
    ) {
      return note;
    }
  }
  return null;
}

/**
 * Convert a click Y position to a pitch on the given stave.
 */
export function getPitchFromClick(clickY: number, staves: StaveInfo[]): Pitch | null {
  // Find which stave the click is on
  const stave = staves.find(info => {
    const topBound = info.topLineY - info.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    const bottomBound = info.bottomLineY + info.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    return clickY >= topBound && clickY <= bottomBound;
  });

  if (!stave) return null;

  // Convert click Y to line position
  const linePosition = (clickY - stave.topLineY) / stave.lineSpacing;

  // Use the stave's clef for pitch conversion
  const pitch = linePositionToPitch(linePosition, stave.clef);

  // Clamp to stave's pitch range if defined
  if (stave.pitchRange) {
    const midi = pitchToMidi(pitch);
    if (midi < stave.pitchRange.low || midi > stave.pitchRange.high) {
      return null;
    }
  }

  return pitch;
}

