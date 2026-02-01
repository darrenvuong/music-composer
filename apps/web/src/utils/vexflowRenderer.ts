import { StaveNote, Dot, Articulation, Annotation, AnnotationVerticalJustify, GraceNote as VFGraceNote, GraceNoteGroup } from 'vexflow';
import type { Duration, NoteElement, Note, Chord, ArticulationType, Dynamic, GraceNote, ClefType } from 'types';
// Import from music-renderer utils directly to avoid React Native imports
import { durationToVexFlow, pitchToVexFlowKey } from 'music-renderer/src/utils/dataToVexFlow';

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
 * Rest positions for different clefs.
 * Rests are centered on the middle line of each clef.
 */
const REST_POSITIONS: Record<ClefType, string> = {
  treble: 'b/4',      // B4 for treble clef (middle line)
  bass: 'd/3',        // D3 for bass clef (middle line)
  alto: 'c/4',        // C4 for alto clef (middle line = middle C)
  tenor: 'a/3',       // A3 for tenor clef (middle line)
  percussion: 'b/4',  // Use treble-like positioning for percussion
};

/**
 * Convert ClefType to VexFlow clef string.
 * VexFlow only accepts: treble, bass, alto, tenor, percussion
 */
function clefToVexFlow(clef: ClefType): string {
  // All our ClefType values match VexFlow's expected strings
  return clef;
}

/**
 * Convert grace notes to VexFlow GraceNoteGroup.
 */
function createGraceNoteGroup(
  graceNotes: GraceNote[],
  clef: ClefType
): GraceNoteGroup {
  const vfGraceNotes = graceNotes.map(gn => {
    // Default grace note duration is eighth note
    const duration = gn.duration
      ? durationToVexFlow(gn.duration)
      : '8';

    const graceNote = new VFGraceNote({
      keys: [pitchToVexFlowKey(gn.pitch)],
      duration,
      clef: clefToVexFlow(clef),
      slash: gn.slash ?? false,
    });

    return graceNote;
  });

  return new GraceNoteGroup(vfGraceNotes);
}

/**
 * Convert a NoteElement to a VexFlow StaveNote.
 * Now accepts all ClefType values for proper multi-track rendering.
 * Supports multiple highlighted IDs for simultaneous note playback.
 */
export function elementToStaveNote(
  element: NoteElement,
  clef: ClefType = 'treble',
  highlightedIds?: Set<string>,
  selectedId?: string | null
): StaveNote {
  const duration = durationToVexFlow(element.duration);
  const isHighlighted = element.id ? (highlightedIds?.has(element.id) ?? false) : false;
  const isSelected = element.id === selectedId;
  const vfClef = clefToVexFlow(clef);

  let staveNote: StaveNote;

  if (element.type === 'note') {
    const note = element as Note;
    staveNote = new StaveNote({
      keys: [pitchToVexFlowKey(note.pitch)],
      duration,
      clef: vfClef,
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
      keys: [REST_POSITIONS[clef]],
      duration: duration + 'r',
      clef: vfClef,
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
      clef: vfClef,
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
      clef: vfClef,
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
  STAVE_HEIGHT: 130,       // Was 180 - reduced for tighter systems
  GRAND_STAFF_SPACING: 130, // Spacing between staves of same track (grand staff) - was 80
  CLEF_WIDTH: 100,
  MIN_NOTE_WIDTH: 45,      // Was 40 - slightly more horizontal space
  MIN_MEASURE_WIDTH: 130,  // Was 120 - better baseline width
  MARGIN: 10,
  LEDGER_LINE_RANGE: 6,    // How many line-spacings above/below staff to allow clicks
  DYNAMICS_OFFSET: 25,     // Offset for dynamics below notes
  TRACK_GAP: 40,           // Vertical gap between different tracks
  BRACE_WIDTH: 15,         // Width for piano brace
} as const;

// Re-export REST_POSITIONS for external use if needed
export { REST_POSITIONS };

/**
 * Calculate measure width based on note count.
 */
export function calculateMeasureWidth(noteCount: number, isFirstInRow: boolean): number {
  const contentWidth = Math.max(LAYOUT.MIN_MEASURE_WIDTH, noteCount * LAYOUT.MIN_NOTE_WIDTH);
  return contentWidth + (isFirstInRow ? LAYOUT.CLEF_WIDTH : 20);
}
