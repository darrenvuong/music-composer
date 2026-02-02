/**
 * VexFlow helper utilities for score rendering.
 *
 * Migrated from utils/vexflowRenderer.ts to consolidate all rendering code
 * in the rendering/ directory.
 */
import { StaveNote, Dot, Articulation, Annotation, AnnotationVerticalJustify, GraceNote as VFGraceNote, GraceNoteGroup } from 'vexflow';
import type { Duration, NoteElement, Note, Chord, ArticulationType, Dynamic, GraceNote, ClefType, MeasureElement, Tuplet } from 'types';
// Import from music-renderer utils directly to avoid React Native imports
import { durationToVexFlow, pitchToVexFlowKey } from 'music-renderer/src/utils/dataToVexFlow';
import { SCORE_MIN_WIDTH } from '../constants/layout';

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

const ATTACK_COLOR = '#2196F3';     // Bright blue for note attack
const SUSTAIN_COLOR = '#90CAF9';    // Faded blue for sustained notes
const SELECTED_COLOR = '#ff5722';   // Orange for selection

/**
 * Rest positions for different clefs.
 * Rests are centered on the middle line of each clef.
 */
export const REST_POSITIONS: Record<ClefType, string> = {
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
 * Supports two-phase highlighting: bright during attack, faded during sustain.
 */
export function elementToStaveNote(
  element: NoteElement,
  clef: ClefType = 'treble',
  attackingIds?: Set<string>,
  sustainingIds?: Set<string>,
  selectedId?: string | null
): StaveNote {
  const duration = durationToVexFlow(element.duration);
  const isAttacking = element.id ? (attackingIds?.has(element.id) ?? false) : false;
  const isSustaining = element.id ? (sustainingIds?.has(element.id) ?? false) : false;
  const isSelected = element.id != null && element.id === selectedId;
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

  // Apply visual styles: selection > attack > sustain
  if (isSelected) {
    staveNote.setStyle({
      fillStyle: SELECTED_COLOR,
      strokeStyle: SELECTED_COLOR,
    });
  } else if (isAttacking) {
    // Bright blue during initial attack phase
    staveNote.setStyle({
      fillStyle: ATTACK_COLOR,
      strokeStyle: ATTACK_COLOR,
    });
  } else if (isSustaining) {
    // Faded blue during sustain phase (pedal-extended notes)
    staveNote.setStyle({
      fillStyle: SUSTAIN_COLOR,
      strokeStyle: SUSTAIN_COLOR,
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
  MEASURES_PER_ROW: 3,     // Target measures per row (3 for dense music, 4 for simpler)
} as const;

/**
 * Count unique beat positions in a measure.
 * This gives a more accurate measure of visual density than note count,
 * since chords (multiple notes on same beat) stack vertically, not horizontally.
 *
 * Normalizes absolute startBeat values to measure-relative positions,
 * then quantizes to sixteenth note resolution (0.25 beats) for grouping.
 * Falls back to element count if no startBeat data available.
 */
export function countBeatPositions(elements: MeasureElement[]): number {
  // First pass: collect all startBeat values and find the minimum
  const allStartBeats: number[] = [];

  for (const el of elements) {
    if (el.type === 'tuplet') {
      const tuplet = el as Tuplet;
      for (const note of tuplet.elements) {
        if (note.startBeat != null) {
          allStartBeats.push(note.startBeat);
        }
      }
    } else {
      const noteEl = el as NoteElement;
      if (noteEl.startBeat != null) {
        allStartBeats.push(noteEl.startBeat);
      }
    }
  }

  // If no startBeat data, fall back to counting elements
  if (allStartBeats.length === 0) {
    return elements.length;
  }

  // Find minimum to normalize (startBeat is absolute from composition start)
  const minBeat = Math.min(...allStartBeats);

  // Second pass: count unique beat positions relative to measure start
  const beats = new Set<number>();
  for (const startBeat of allStartBeats) {
    // Normalize to measure-relative, then quantize to sixteenth notes
    const relativeBeat = startBeat - minBeat;
    beats.add(Math.round(relativeBeat * 4) / 4);
  }

  return Math.max(beats.size, 1);
}

/**
 * Calculate measure width for consistent 4-measures-per-row layout.
 *
 * Professional music engraving uses fixed measures per system (line),
 * with dense measures compressed and sparse measures stretched.
 * This ensures visual consistency regardless of note density.
 *
 * The actual spacing within measures is handled by VexFlow's Formatter,
 * and rows are justified to fill available width by groupMeasuresIntoRows.
 */
export function calculateMeasureWidth(_elements: MeasureElement[], isFirstInRow: boolean, availableWidth = SCORE_MIN_WIDTH): number {
  // Target: N measures per row (configured in LAYOUT)
  // Formula: clef + N*content + (N-1)*gaps = availableWidth - margins
  // First measure gets clef (100px), others get gap (20px)

  const clefAndGaps = LAYOUT.CLEF_WIDTH + (LAYOUT.MEASURES_PER_ROW - 1) * 20 + LAYOUT.MARGIN * 2;
  const contentWidth = (availableWidth - clefAndGaps) / LAYOUT.MEASURES_PER_ROW;

  // Ensure minimum readability
  const finalWidth = Math.max(contentWidth, LAYOUT.MIN_MEASURE_WIDTH);

  return finalWidth + (isFirstInRow ? LAYOUT.CLEF_WIDTH : 20);
}
