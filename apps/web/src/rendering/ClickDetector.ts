/**
 * Click detection for score interaction.
 *
 * Extracted from ScoreView.tsx for testability and reuse.
 * Implements the ClickDetector interface from types/renderer.ts.
 */
import type { Pitch, NoteElement } from 'types';
import type { ClickDetector, ClickTarget, StaveInfo } from '../types/renderer';
import { linePositionToPitch, pitchToMidi } from 'music-engine';
import { LAYOUT } from './vexflowHelpers';

/**
 * Collected note info for hit testing.
 * This is a more specific type used internally that includes the VexFlow StaveNote.
 */
export interface CollectedNote {
  /** The VexFlow StaveNote object */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  staveNote: any;
  /** Original element for type detection */
  element: NoteElement;
  /** Cumulative beat position across all measures */
  globalBeat: number;
  /** Which row this note is on */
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
  // Find the note whose bounding box contains the click position
  for (const note of notes) {
    try {
      const bbox = note.staveNote.getBoundingBox();
      if (bbox) {
        // Add some padding for easier clicking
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
    } catch {
      // getBoundingBox may throw if note not rendered yet
      continue;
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

/**
 * Default click detector implementation.
 */
export class DefaultClickDetector implements ClickDetector {
  /**
   * Find what was clicked at the given position.
   * Note: This uses the generic RenderedNote type from the interface,
   * but internally we need the VexFlow-specific CollectedNote for bounding box access.
   */
  findTarget(
    _x: number,
    y: number,
    _renderedNotes: unknown[], // Interface uses RenderedNote[], we cast internally
    staves: StaveInfo[]
  ): ClickTarget {
    // Find which stave was clicked
    const clickedStave = findStaveAtPosition(y, staves);

    if (!clickedStave) {
      return { type: 'none' };
    }

    // Note: For full implementation, we'd need to check renderedNotes
    // but that requires VexFlow-specific bounding box access.
    // The ScoreView still handles note clicking directly for now.

    // Return staff click with pitch
    const pitch = this.positionToPitch(y, staves);
    return {
      type: 'staff',
      pitch: pitch ?? undefined,
      trackId: clickedStave.trackId,
      staveIndex: clickedStave.staveIndex,
    };
  }

  /**
   * Convert a position to a pitch.
   */
  positionToPitch(y: number, staves: StaveInfo[]): Pitch | null {
    return getPitchFromClick(y, staves);
  }
}

/**
 * Create a click detector instance.
 */
export function createClickDetector(): ClickDetector {
  return new DefaultClickDetector();
}
