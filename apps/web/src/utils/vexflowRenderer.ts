import { StaveNote, Dot } from 'vexflow';
import type { Duration, NoteElement, Note, Chord } from 'types';
import { pitchToVexFlowKey } from './pitchUtils';

/**
 * Check if a duration is dotted (numerator === 3).
 */
function isDottedDuration(duration: Duration): boolean {
  return duration.numerator === 3;
}

const HIGHLIGHT_COLOR = '#2196F3';

/**
 * Convert Duration to VexFlow duration string.
 */
export function durationToVexFlow(duration: Duration): string {
  const { numerator, denominator } = duration;

  if (numerator === 1) {
    switch (denominator) {
      case 1: return 'w';
      case 2: return 'h';
      case 4: return 'q';
      case 8: return '8';
      case 16: return '16';
      case 32: return '32';
      default: return 'q';
    }
  }

  // Dotted notes (3/2 of base duration)
  if (numerator === 3) {
    switch (denominator) {
      case 2: return 'wd';   // dotted whole
      case 4: return 'hd';   // dotted half
      case 8: return 'qd';   // dotted quarter
      case 16: return '8d';  // dotted eighth
      case 32: return '16d'; // dotted sixteenth
    }
  }

  return 'q';
}

/**
 * Convert a NoteElement to a VexFlow StaveNote.
 */
export function elementToStaveNote(
  element: NoteElement,
  clef: 'treble' | 'bass' = 'treble',
  highlightedId?: string | null
): StaveNote {
  const duration = durationToVexFlow(element.duration);
  const isHighlighted = element.id === highlightedId;

  let staveNote: StaveNote;

  if (element.type === 'note') {
    const note = element as Note;
    staveNote = new StaveNote({
      keys: [pitchToVexFlowKey(note.pitch)],
      duration,
      clef,
      autoStem: true,
    });
    // Add dot if duration is dotted
    if (isDottedDuration(element.duration)) {
      staveNote.addModifier(new Dot(), 0);
    }
  } else if (element.type === 'rest') {
    staveNote = new StaveNote({
      keys: [clef === 'treble' ? 'b/4' : 'd/3'],
      duration: duration + 'r',
      clef,
    });
    // Add dot if duration is dotted
    if (isDottedDuration(element.duration)) {
      staveNote.addModifier(new Dot(), 0);
    }
  } else if (element.type === 'chord') {
    const chord = element as Chord;
    const keys = chord.notes.map(n => pitchToVexFlowKey(n.pitch));
    staveNote = new StaveNote({
      keys,
      duration,
      clef,
      autoStem: true,
    });
    // Add dot if duration is dotted
    if (isDottedDuration(element.duration)) {
      staveNote.addModifier(new Dot(), 0);
    }
  } else {
    // Fallback
    staveNote = new StaveNote({
      keys: ['c/4'],
      duration: 'q',
      clef,
    });
  }

  if (isHighlighted) {
    staveNote.setStyle({
      fillStyle: HIGHLIGHT_COLOR,
      strokeStyle: HIGHLIGHT_COLOR,
    });
  }

  return staveNote;
}

/**
 * Layout constants for score rendering.
 */
export const LAYOUT = {
  STAVE_HEIGHT: 160,
  CLEF_WIDTH: 100,
  MIN_NOTE_WIDTH: 40,
  MIN_MEASURE_WIDTH: 120,
  MARGIN: 10,
  LEDGER_LINE_RANGE: 6, // How many line-spacings above/below staff to allow clicks
} as const;

/**
 * Calculate measure width based on note count.
 */
export function calculateMeasureWidth(noteCount: number, isFirstInRow: boolean): number {
  const contentWidth = Math.max(LAYOUT.MIN_MEASURE_WIDTH, noteCount * LAYOUT.MIN_NOTE_WIDTH);
  return contentWidth + (isFirstInRow ? LAYOUT.CLEF_WIDTH : 20);
}
