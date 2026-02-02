/**
 * VexFlow-based notation renderer.
 *
 * Encapsulates VexFlow rendering logic extracted from ScoreView.
 * This module contains the rendering helper functions that were previously
 * inline in ScoreView.tsx.
 */
import {
  Renderer,
  Stave,
  Voice,
  Formatter,
  Accidental,
  PedalMarking,
  StaveNote,
  StaveTie,
  Tuplet as VFTuplet,
  StaveHairpin,
  StaveConnector,
  Beam,
} from 'vexflow';
import type {
  MeasureElement,
  NoteElement,
  PedalEvent,
  Tuplet,
  HairpinEvent,
  ClefType,
  Note,
  Chord,
} from 'types';
import { keySignatureToVexFlow } from 'music-engine';
import { elementToStaveNote, LAYOUT } from './vexflowHelpers';
import type { CollectedNote } from './ClickDetector';
import type { StaveInfo } from '../types/renderer';

/**
 * Initialize the VexFlow renderer on a container element.
 */
export function initializeRenderer(
  container: HTMLDivElement,
  width: number,
  height: number
): { renderer: Renderer; context: ReturnType<Renderer['getContext']> } {
  container.innerHTML = '';
  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(width, height);
  const context = renderer.getContext();

  // Set background
  context.setFillStyle('#fff');
  context.fillRect(0, 0, width, height);
  context.setFillStyle('#000');

  return { renderer, context };
}

/**
 * Render measure notes to VexFlow.
 */
export function renderMeasureNotes(
  context: ReturnType<Renderer['getContext']>,
  stave: Stave,
  elements: MeasureElement[],
  clef: ClefType,
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  staveWidth: number,
  isFirstInRow: boolean,
  attackingElementIds: Set<string> | undefined,
  sustainingElementIds: Set<string> | undefined,
  selectedElementId: string | null | undefined
): { staveNotes: StaveNote[]; flatElements: NoteElement[] } {
  const voice = new Voice({
    numBeats: timeSignature.numerator,
    beatValue: timeSignature.denominator,
  });
  voice.setMode(Voice.Mode.SOFT);

  const staveNotes: StaveNote[] = [];
  const flatElements: NoteElement[] = [];
  const vfTuplets: VFTuplet[] = [];

  for (const el of elements) {
    if (el.type === 'tuplet') {
      const tuplet = el as Tuplet;
      const tupletNotes: StaveNote[] = [];

      for (const tupletEl of tuplet.elements) {
        const staveNote = elementToStaveNote(tupletEl, clef, attackingElementIds, sustainingElementIds, selectedElementId);
        staveNotes.push(staveNote);
        tupletNotes.push(staveNote);
        flatElements.push(tupletEl);
      }

      const vfTuplet = new VFTuplet(tupletNotes, {
        numNotes: tuplet.ratio.actual,
        notesOccupied: tuplet.ratio.normal,
        bracketed: tuplet.bracket ?? true,
      });
      vfTuplets.push(vfTuplet);
    } else {
      const staveNote = elementToStaveNote(el, clef, attackingElementIds, sustainingElementIds, selectedElementId);
      staveNotes.push(staveNote);
      flatElements.push(el);
    }
  }

  voice.addTickables(staveNotes);
  Accidental.applyAccidentals([voice], keySignatureToVexFlow(keySignature.fifths));

  const leftPadding = isFirstInRow ? LAYOUT.CLEF_WIDTH : 30;
  const rightPadding = 20;
  const formattingWidth = staveWidth - leftPadding - rightPadding;
  new Formatter().joinVoices([voice]).format([voice], formattingWidth);
  voice.draw(context, stave);

  // Generate and draw beams
  const beamableNotes = staveNotes.filter(note => {
    const duration = note.getDuration();
    return /^(8|16|32|64)d?$/.test(duration);
  });

  if (beamableNotes.length > 1) {
    try {
      const beams = Beam.generateBeams(beamableNotes, {
        beamRests: false,
        maintainStemDirections: true,
      });
      for (const beam of beams) {
        beam.setContext(context).draw();
      }
    } catch {
      // Beaming can fail for edge cases
    }
  }

  // Draw tuplet brackets
  for (const vfTuplet of vfTuplets) {
    vfTuplet.setContext(context).draw();
  }

  return { staveNotes, flatElements };
}

/**
 * Render an empty stave (for empty compositions).
 */
export function renderEmptyStave(
  context: ReturnType<Renderer['getContext']>,
  width: number,
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  stavesInfo: StaveInfo[],
  clef: ClefType = 'treble',
  trackId: string = ''
): void {
  const stave = new Stave(LAYOUT.MARGIN, 50, width - LAYOUT.MARGIN * 2);
  stave.addClef(clef);
  stave.addTimeSignature(`${timeSignature.numerator}/${timeSignature.denominator}`);
  stave.addKeySignature(keySignatureToVexFlow(keySignature.fifths));
  stave.setContext(context).draw();

  const topLineY = stave.getYForLine(0);
  const bottomLineY = stave.getYForLine(4);
  stavesInfo.push({
    topLineY,
    bottomLineY,
    lineSpacing: (bottomLineY - topLineY) / 4,
    clef,
    trackId,
    trackIndex: 0,
    staveIndex: 0,
  });
}

/**
 * Render pedal markings.
 */
export function renderPedalMarkings(
  context: ReturnType<Renderer['getContext']>,
  pedalEvents: PedalEvent[],
  collectedNotes: CollectedNote[]
): void {
  const findNoteAtBeat = (targetBeat: number, rowIndex?: number): CollectedNote | null => {
    let closestNote: CollectedNote | null = null;
    let closestDiff = Infinity;

    for (const note of collectedNotes) {
      if (rowIndex !== undefined && note.rowIndex !== rowIndex) continue;
      const diff = Math.abs(note.globalBeat - targetBeat);
      if (diff < closestDiff) {
        closestDiff = diff;
        closestNote = note;
      }
    }

    return closestNote;
  };

  pedalEvents.forEach(event => {
    const startNoteInfo = findNoteAtBeat(event.startBeat);
    const endNoteInfo = findNoteAtBeat(event.endBeat, startNoteInfo?.rowIndex);

    if (!startNoteInfo || !endNoteInfo) return;
    if (startNoteInfo.rowIndex !== endNoteInfo.rowIndex) return;

    let pedalMarking: PedalMarking;

    switch (event.pedalType) {
      case 'sustain':
        pedalMarking = PedalMarking.createSustain([startNoteInfo.staveNote, endNoteInfo.staveNote]);
        break;
      case 'sostenuto':
        pedalMarking = PedalMarking.createSostenuto([startNoteInfo.staveNote, endNoteInfo.staveNote]);
        break;
      case 'soft':
        pedalMarking = PedalMarking.createUnaCorda([startNoteInfo.staveNote, endNoteInfo.staveNote]);
        break;
      default:
        pedalMarking = PedalMarking.createSustain([startNoteInfo.staveNote, endNoteInfo.staveNote]);
    }

    pedalMarking.setFont('Bravura,Academico', 16);
    pedalMarking.setContext(context).draw();
  });
}

/**
 * Render ties between notes.
 */
export function renderTies(
  context: ReturnType<Renderer['getContext']>,
  collectedNotes: CollectedNote[]
): void {
  for (let i = 0; i < collectedNotes.length - 1; i++) {
    const current = collectedNotes[i];
    const next = collectedNotes[i + 1];

    if (current.element.type === 'rest' || next.element.type === 'rest') continue;

    const currentNote = current.element;
    const nextNote = next.element;

    if (currentNote.type === 'note' && nextNote.type === 'note') {
      const currNote = currentNote as Note;
      const nxtNote = nextNote as Note;

      if (currNote.tieStart && nxtNote.tieEnd) {
        if (!current.staveNote || !next.staveNote) {
          console.warn('Tie notes missing staveNote - skipping tie');
          continue;
        }

        const tie = new StaveTie({
          firstNote: current.staveNote,
          lastNote: next.staveNote,
          firstIndexes: [0],
          lastIndexes: [0],
        });

        tie.setContext(context).draw();
      }
    }
  }
}

/**
 * Render hairpin markings (crescendo/diminuendo).
 */
export function renderHairpinMarkings(
  context: ReturnType<Renderer['getContext']>,
  hairpinEvents: HairpinEvent[],
  collectedNotes: CollectedNote[]
): void {
  const findNoteAtOrAfterBeat = (targetBeat: number): CollectedNote | null => {
    let closestNote: CollectedNote | null = null;
    let closestDiff = Infinity;

    for (const note of collectedNotes) {
      if (note.globalBeat >= targetBeat - 0.01) {
        const diff = note.globalBeat - targetBeat;
        if (diff < closestDiff) {
          closestDiff = diff;
          closestNote = note;
        }
      }
    }

    return closestNote;
  };

  const findNoteAtOrBeforeBeat = (targetBeat: number): CollectedNote | null => {
    let closestNote: CollectedNote | null = null;
    let closestDiff = Infinity;

    for (const note of collectedNotes) {
      if (note.globalBeat <= targetBeat + 0.01) {
        const diff = targetBeat - note.globalBeat;
        if (diff < closestDiff) {
          closestDiff = diff;
          closestNote = note;
        }
      }
    }

    return closestNote;
  };

  hairpinEvents.forEach(event => {
    const startNoteInfo = findNoteAtOrAfterBeat(event.startBeat);
    const endNoteInfo = findNoteAtOrBeforeBeat(event.endBeat);

    if (!startNoteInfo || !endNoteInfo) return;
    if (startNoteInfo.rowIndex !== endNoteInfo.rowIndex) return;
    if (startNoteInfo.globalBeat >= endNoteInfo.globalBeat) return;

    const startNote = startNoteInfo.staveNote;
    const endNote = endNoteInfo.staveNote;

    const hairpinType = event.direction === 'crescendo'
      ? StaveHairpin.type.CRESC
      : StaveHairpin.type.DECRESC;

    const hairpin = new StaveHairpin(
      { firstNote: startNote, lastNote: endNote },
      hairpinType
    );

    hairpin.setPosition(1);
    hairpin.setRenderOptions({
      leftShiftPx: 0,
      rightShiftPx: 0,
      height: 10,
      yShift: 30,
    });

    hairpin.setContext(context).draw();
  });
}

/**
 * Draw stave connectors (braces, barlines).
 */
export function drawStaveConnectors(
  context: ReturnType<Renderer['getContext']>,
  trackStaves: Stave[],
  stavesByMeasure: Map<number, Stave[]>
): void {
  // Draw brace connecting staves of the same track
  if (trackStaves.length > 1) {
    const topStave = trackStaves[0];
    const bottomStave = trackStaves[trackStaves.length - 1];

    const brace = new StaveConnector(topStave, bottomStave);
    brace.setType(StaveConnector.type.BRACE);
    brace.setContext(context).draw();

    const singleLeft = new StaveConnector(topStave, bottomStave);
    singleLeft.setType(StaveConnector.type.SINGLE_LEFT);
    singleLeft.setContext(context).draw();
  }

  // Draw barline connectors for each measure
  stavesByMeasure.forEach((measureStaves) => {
    if (measureStaves.length > 1) {
      const topStave = measureStaves[0];
      const bottomStave = measureStaves[measureStaves.length - 1];

      const connector = new StaveConnector(topStave, bottomStave);
      connector.setType(StaveConnector.type.SINGLE_RIGHT);
      connector.setContext(context).draw();
    }
  });
}

/**
 * Count rendered notes (excluding rests and tieEnd notes).
 */
export function countRenderedNotes(collectedNotes: CollectedNote[]): number {
  let notesRendered = 0;
  for (const cn of collectedNotes) {
    if (cn.element.type === 'rest') continue;
    if (cn.element.type === 'chord') {
      const chord = cn.element as Chord;
      notesRendered += chord.notes.length;
    } else if (cn.element.type === 'note') {
      const note = cn.element as Note;
      if (!note.tieEnd) {
        notesRendered += 1;
      }
    } else {
      notesRendered += 1;
    }
  }
  return notesRendered;
}

// Re-export Stave type for use in ScoreView
export { Stave };
