import { useRef, useEffect, useCallback } from 'react';
import { Renderer, Stave, Voice, Formatter, Accidental } from 'vexflow';
import type { Composition, Pitch, NoteElement, MeasureElement } from 'types';
import { linePositionToPitch, keySignatureToVexFlow } from '../utils/pitchUtils';
import { elementToStaveNote, calculateMeasureWidth, LAYOUT } from '../utils/vexflowRenderer';

interface StaveInfo {
  topLineY: number;
  bottomLineY: number;
  lineSpacing: number;
}

interface ScoreViewProps {
  composition: Composition | null;
  width: number;
  highlightedElementId?: string | null;
  onStaffClick?: (pitch: Pitch) => void;
}

export function ScoreView({
  composition,
  width,
  highlightedElementId,
  onStaffClick,
}: ScoreViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stavesRef = useRef<StaveInfo[]>([]);

  const render = useCallback(() => {
    if (!containerRef.current || !composition) return;

    containerRef.current.innerHTML = '';
    stavesRef.current = [];

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    const { timeSignature, keySignature } = composition;

    // Group measures into rows based on available width
    const rows = groupMeasuresIntoRows(measures, width);
    const height = rows.length * LAYOUT.STAVE_HEIGHT + 80;

    const renderer = new Renderer(containerRef.current, Renderer.Backends.SVG);
    renderer.resize(width, height);
    const context = renderer.getContext();

    // Background
    context.setFillStyle('#fff');
    context.fillRect(0, 0, width, height);
    context.setFillStyle('#000');

    // Render each row
    rows.forEach((rowMeasureIndices, rowIndex) => {
      renderRow(
        context,
        measures,
        rowMeasureIndices,
        rowIndex,
        timeSignature,
        keySignature,
        highlightedElementId,
        stavesRef.current,
        composition.tempo
      );
    });

    // Empty composition - draw empty stave
    if (measures.length === 0) {
      renderEmptyStave(context, width, timeSignature, keySignature, stavesRef.current);
    }
  }, [composition, width, highlightedElementId]);

  useEffect(() => {
    render();
  }, [render]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!onStaffClick || stavesRef.current.length === 0) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clickY = e.clientY - rect.top;
    const pitch = getPitchFromClick(clickY, stavesRef.current);

    if (pitch) {
      onStaffClick(pitch);
    }
  }, [onStaffClick]);

  if (!composition) {
    return <div style={{ width, height: 150, backgroundColor: '#f5f5f5' }} />;
  }

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      style={{ width, cursor: 'crosshair' }}
    />
  );
}

// --- Helper Functions ---

function groupMeasuresIntoRows(
  measures: { elements: unknown[] }[],
  availableWidth: number
): number[][] {
  const rows: number[][] = [];
  let currentRow: number[] = [];
  let currentRowWidth = LAYOUT.MARGIN;

  const numMeasures = Math.max(1, measures.length);

  for (let i = 0; i < numMeasures; i++) {
    const isFirstInRow = currentRow.length === 0;
    const noteCount = measures[i]?.elements.length ?? 0;
    const measureWidth = calculateMeasureWidth(noteCount, isFirstInRow);

    if (currentRowWidth + measureWidth > availableWidth - LAYOUT.MARGIN && currentRow.length > 0) {
      rows.push(currentRow);
      currentRow = [i];
      currentRowWidth = LAYOUT.MARGIN + calculateMeasureWidth(noteCount, true);
    } else {
      currentRow.push(i);
      currentRowWidth += measureWidth;
    }
  }

  if (currentRow.length > 0) {
    rows.push(currentRow);
  }

  return rows;
}

function renderRow(
  context: ReturnType<Renderer['getContext']>,
  measures: { elements: MeasureElement[] }[],
  measureIndices: number[],
  rowIndex: number,
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  highlightedElementId: string | null | undefined,
  stavesInfo: StaveInfo[],
  tempo?: number
): void {
  const rowY = rowIndex * LAYOUT.STAVE_HEIGHT + 50;
  let x = LAYOUT.MARGIN;

  measureIndices.forEach((measureIndex, indexInRow) => {
    const isFirstInRow = indexInRow === 0;
    const measure = measures[measureIndex];
    const noteCount = measure?.elements.length ?? 0;
    const staveWidth = calculateMeasureWidth(noteCount, isFirstInRow);

    const stave = new Stave(x, rowY, staveWidth);

    if (isFirstInRow) {
      stave.addClef('treble');
      if (rowIndex === 0) {
        stave.addTimeSignature(`${timeSignature.numerator}/${timeSignature.denominator}`);
        stave.addKeySignature(keySignatureToVexFlow(keySignature.fifths));
        // Add tempo marking on first measure
        if (tempo) {
          const durationMap: Record<number, string> = {
            1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16',
          };
          const duration = durationMap[timeSignature.denominator] ?? 'q';
          stave.setTempo({ duration, bpm: tempo, dots: 0 }, -30);
        }
      }
    }

    stave.setContext(context).draw();

    // Store stave info for click detection
    const topLineY = stave.getYForLine(0);
    const bottomLineY = stave.getYForLine(4);
    const lineSpacing = (bottomLineY - topLineY) / 4;
    stavesInfo.push({ topLineY, bottomLineY, lineSpacing });

    // Render notes
    if (measure && measure.elements.length > 0) {
      renderMeasureNotes(
        context,
        stave,
        measure.elements,
        timeSignature,
        keySignature,
        staveWidth,
        isFirstInRow,
        highlightedElementId
      );
    }

    x += staveWidth;
  });
}

function renderMeasureNotes(
  context: ReturnType<Renderer['getContext']>,
  stave: Stave,
  elements: MeasureElement[],
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  staveWidth: number,
  isFirstInRow: boolean,
  highlightedElementId: string | null | undefined
): void {
  const voice = new Voice({
    numBeats: timeSignature.numerator,
    beatValue: timeSignature.denominator,
  });
  voice.setMode(Voice.Mode.SOFT);

  // Filter out tuplets (not yet supported in rendering)
  const noteElements = elements.filter((el): el is NoteElement => el.type !== 'tuplet');
  const staveNotes = noteElements.map(el => elementToStaveNote(el, 'treble', highlightedElementId));

  voice.addTickables(staveNotes);

  Accidental.applyAccidentals([voice], keySignatureToVexFlow(keySignature.fifths));

  const formattingWidth = staveWidth - (isFirstInRow ? LAYOUT.CLEF_WIDTH : 30);
  new Formatter().joinVoices([voice]).format([voice], formattingWidth);
  voice.draw(context, stave);
}

function renderEmptyStave(
  context: ReturnType<Renderer['getContext']>,
  width: number,
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  stavesInfo: StaveInfo[]
): void {
  const stave = new Stave(LAYOUT.MARGIN, 50, width - LAYOUT.MARGIN * 2);
  stave.addClef('treble');
  stave.addTimeSignature(`${timeSignature.numerator}/${timeSignature.denominator}`);
  stave.addKeySignature(keySignatureToVexFlow(keySignature.fifths));
  stave.setContext(context).draw();

  const topLineY = stave.getYForLine(0);
  const bottomLineY = stave.getYForLine(4);
  stavesInfo.push({
    topLineY,
    bottomLineY,
    lineSpacing: (bottomLineY - topLineY) / 4,
  });
}

function getPitchFromClick(clickY: number, staves: StaveInfo[]): Pitch | null {
  // Find which stave the click is on
  const stave = staves.find(info => {
    const topBound = info.topLineY - info.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    const bottomBound = info.bottomLineY + info.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    return clickY >= topBound && clickY <= bottomBound;
  });

  if (!stave) return null;

  // Convert click Y to line position
  const linePosition = (clickY - stave.topLineY) / stave.lineSpacing;

  return linePositionToPitch(linePosition);
}
