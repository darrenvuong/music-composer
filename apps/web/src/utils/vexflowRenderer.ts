import { StaveNote, Dot, Articulation, Annotation, AnnotationVerticalJustify, GraceNote as VFGraceNote, GraceNoteGroup } from 'vexflow';
import type { Duration, NoteElement, Note, Chord, ArticulationType, Dynamic, GraceNote } from 'types';
import { pitchToVexFlowKey } from './pitchUtils';

/**
 * Map articulation types to VexFlow articulation codes.
 * See: https://github.com/0xfe/vexflow/wiki/Articulations-&-Ornaments
 */
const ARTICULATION_MAP: Record<ArticulationType, string> = {
  staccato: 'a.',        // dot
  staccatissimo: 'av',   // wedge/triangle
  accent: 'a>',          // accent mark
  tenuto: 'a-',          // horizontal line
  marcato: 'a^',         // up-pointing wedge (like accent but stronger)
  fermata: 'a@a',        // fermata (bird's eye)
};

/**
 * Map dynamic markings to display text.
 */
const DYNAMIC_TEXT: Record<Dynamic, string> = {
  ppp: 'ppp',
  pp: 'pp',
  p: 'p',
  mp: 'mp',
  mf: 'mf',
  f: 'f',
  ff: 'ff',
  fff: 'fff',
};

/**
 * Check if a duration is dotted (numerator === 3).
 */
function isDottedDuration(duration: Duration): boolean {
  return duration.numerator === 3;
}

const HIGHLIGHT_COLOR = '#2196F3';  // Blue for playback highlight
const SELECTED_COLOR = '#ff5722';   // Orange for selection

/**
 * Convert grace notes to VexFlow GraceNoteGroup.
 */
function createGraceNoteGroup(
  graceNotes: GraceNote[],
  clef: 'treble' | 'bass'
): GraceNoteGroup {
  const vfGraceNotes = graceNotes.map(gn => {
    // Default grace note duration is eighth note
    const duration = gn.duration
      ? durationToVexFlow(gn.duration)
      : '8';

    const graceNote = new VFGraceNote({
      keys: [pitchToVexFlowKey(gn.pitch)],
      duration,
      clef,
      slash: gn.slash ?? false,
    });

    return graceNote;
  });

  return new GraceNoteGroup(vfGraceNotes);
}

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
  highlightedId?: string | null,
  selectedId?: string | null
): StaveNote {
  const duration = durationToVexFlow(element.duration);
  const isHighlighted = element.id === highlightedId;
  const isSelected = element.id === selectedId;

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
    // Add grace notes if present
    if (note.graceNotes && note.graceNotes.length > 0) {
      const graceNoteGroup = createGraceNoteGroup(note.graceNotes, clef);
      staveNote.addModifier(graceNoteGroup, 0);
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

  // Apply visual styles: selection takes precedence, then highlight
  if (isSelected) {
    staveNote.setStyle({
      fillStyle: SELECTED_COLOR,
      strokeStyle: SELECTED_COLOR,
    });
  } else if (isHighlighted) {
    staveNote.setStyle({
      fillStyle: HIGHLIGHT_COLOR,
      strokeStyle: HIGHLIGHT_COLOR,
    });
  }

  // Add articulations if present
  if ('articulations' in element && element.articulations && element.articulations.length > 0) {
    for (const art of element.articulations) {
      const vexCode = ARTICULATION_MAP[art];
      if (vexCode) {
        const articulation = new Articulation(vexCode);
        // Position fermata above, others follow stem direction
        if (art === 'fermata') {
          articulation.setPosition(3); // ABOVE
        }
        staveNote.addModifier(articulation, 0);
      }
    }
  }

  // Add dynamic marking if present
  if ('dynamic' in element && element.dynamic) {
    const dynamicText = DYNAMIC_TEXT[element.dynamic];
    if (dynamicText) {
      const annotation = new Annotation(dynamicText);
      annotation.setVerticalJustification(AnnotationVerticalJustify.BOTTOM);
      annotation.setFont('Times', 12, 'bold italic');
      staveNote.addModifier(annotation, 0);
    }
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
