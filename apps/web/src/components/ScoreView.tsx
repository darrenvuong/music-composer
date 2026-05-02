import { useRef, useEffect, useCallback } from 'react';
import { Renderer, Stave, StaveConnector } from 'vexflow';
import type { Composition, Pitch, MeasureElement, TempoEvent, Track, ClefType } from 'types';
import { keySignatureToVexFlow } from 'music-engine';
import { LAYOUT, ATTACK_COLOR, SUSTAIN_COLOR } from '../rendering/vexflowHelpers';
import {
  getTrackStaveInfo,
  getTrackMeasures,
  getMaxMeasuresAcrossTracks,
  groupMeasuresIntoRows,
  calculateSystemHeight,
} from '../rendering/LayoutEngine';
import {
  findStaveAtPosition,
  findNoteAtPosition,
  getPitchFromClick,
  type CollectedNote,
} from '../rendering/ClickDetector';
import {
  renderMeasureNotes,
  renderEmptyStave,
  renderPedalMarkings,
  renderTies,
  renderHairpinMarkings,
} from '../rendering/VexFlowRenderer';

interface StaveInfo {
  topLineY: number;
  bottomLineY: number;
  lineSpacing: number;
  clef: ClefType;      // Track's clef for pitch conversion
  trackId: string;     // Which track this stave belongs to
  trackIndex: number;  // Index of the track
  staveIndex: number;  // Which stave within the track (for multi-stave instruments)
  pitchRange?: { low: number; high: number }; // MIDI range for click clamping
  measureIndex?: number;  // Which measure this stave segment represents
  startX?: number;        // Left edge X coordinate
  endX?: number;          // Right edge X coordinate
}

interface ScoreViewProps {
  composition: Composition | null;
  width: number;
  /** Set of element IDs in attack phase (bright highlight) */
  attackingElementIds?: Set<string>;
  /** Set of element IDs in sustain phase (faded highlight) */
  sustainingElementIds?: Set<string>;
  selectedElementId?: string | null;
  selectedTrackId?: string | null;
  selectedStaveIndex?: number;
  onStaffClick?: (pitch: Pitch, measureIndex?: number) => void;
  onNoteClick?: (elementId: string) => void;
  onTrackSelect?: (trackId: string, staveIndex: number) => void;
  /** Callback reporting the count of notes/chords actually rendered (excludes rests) */
  onRenderComplete?: (notesRenderedCount: number) => void;
  /** Optional ref to receive the rendered SVG element for export */
  svgRef?: React.RefObject<SVGElement | null>;
}

export function ScoreView({
  composition,
  width,
  attackingElementIds,
  sustainingElementIds,
  selectedElementId,
  selectedTrackId,
  selectedStaveIndex,
  onStaffClick,
  onNoteClick,
  onTrackSelect,
  onRenderComplete,
  svgRef,
}: ScoreViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stavesRef = useRef<StaveInfo[]>([]);
  const collectedNotesRef = useRef<CollectedNote[]>([]);

  const render = useCallback(() => {
    if (!containerRef.current || !composition) return;

    containerRef.current.innerHTML = '';
    stavesRef.current = [];

    const { timeSignature, keySignature } = composition;

    // Calculate total stave count across all tracks
    const trackStaveInfo = getTrackStaveInfo(composition.tracks);

    // Get maximum measure count across all tracks for row grouping
    // Different tracks may have different measure counts during editing
    const measures = getMaxMeasuresAcrossTracks(composition.tracks);

    // Group measures into rows based on available width
    const rows = groupMeasuresIntoRows(measures, width);

    // Calculate system height using layout engine
    const systemHeight = calculateSystemHeight(trackStaveInfo);

    // Height = rows * system height + padding
    const height = rows.length * systemHeight + 80;

    const renderer = new Renderer(containerRef.current, Renderer.Backends.SVG);
    renderer.resize(width, height);
    const context = renderer.getContext();

    // Background
    context.setFillStyle('#fff');
    context.fillRect(0, 0, width, height);
    context.setFillStyle('#000');

    // Collect notes for pedal rendering
    const collectedNotes: CollectedNote[] = [];

    // Render each row (system)
    rows.forEach((rowInfo, rowIndex) => {
      // Calculate base Y for this system
      const systemY = rowIndex * systemHeight + 50;
      let currentY = systemY;

      // Render each track's staves within this system
      trackStaveInfo.forEach((trackInfo, trackIndex) => {
        const track = composition.tracks[trackIndex];

        // Store staves for this track to draw connectors
        const trackStaves: Stave[] = [];

        // Collect all staves per measure index for barline connectors
        const stavesByMeasure: Map<number, Stave[]> = new Map();

        trackInfo.clefs.forEach((clef, staveIndex) => {
          // Get measures for this specific stave (for multi-stave instruments)
          const staveMeasures = getStaveMeasures(track, staveIndex) ?? getTrackMeasures(track);

          // Render and get ALL staves for connectors
          const rowStaves = renderTrackRow(
            context,
            staveMeasures,
            rowInfo.measureIndices,
            rowInfo.measureWidths,
            rowIndex,
            currentY,
            clef,
            track.id,
            trackIndex,
            staveIndex,
            trackInfo.name,
            timeSignature,
            keySignature,
            selectedElementId,
            selectedTrackId,
            selectedStaveIndex,
            stavesRef.current,
            collectedNotes,
            trackStaveInfo.length > 1,
            composition.tempo,
            composition.tempoEvents,
            trackInfo.pitchRanges[staveIndex]
          );

          // Group staves by measure index for connector drawing
          rowStaves.forEach((stave, idx) => {
            const measureIdx = rowInfo.measureIndices[idx];
            if (!stavesByMeasure.has(measureIdx)) {
              stavesByMeasure.set(measureIdx, []);
            }
            stavesByMeasure.get(measureIdx)!.push(stave);
          });

          // Keep first stave for brace drawing
          if (rowStaves.length > 0) {
            trackStaves.push(rowStaves[0]);
          }

          // Use GRAND_STAFF_SPACING between staves of same track, STAVE_HEIGHT for first
          if (staveIndex === 0) {
            currentY += LAYOUT.STAVE_HEIGHT;
          } else {
            currentY += LAYOUT.GRAND_STAFF_SPACING;
          }
        });

        // Draw brace connecting staves of the same track (for multi-stave instruments)
        if (trackStaves.length > 1) {
          const topStave = trackStaves[0];
          const bottomStave = trackStaves[trackStaves.length - 1];

          // Draw brace on the left
          const brace = new StaveConnector(topStave, bottomStave);
          brace.setType(StaveConnector.type.BRACE);
          brace.setContext(context).draw();

          // Draw single line on left (after brace)
          const singleLeft = new StaveConnector(topStave, bottomStave);
          singleLeft.setType(StaveConnector.type.SINGLE_LEFT);
          singleLeft.setContext(context).draw();
        }

        // Draw barline connectors for each measure (connecting treble and bass)
        // Use StaveConnector which works reliably (like the brace)
        stavesByMeasure.forEach((measureStaves) => {
          if (measureStaves.length > 1) {
            const topStave = measureStaves[0];
            const bottomStave = measureStaves[measureStaves.length - 1];

            // Draw vertical barline connecting the staves
            const connector = new StaveConnector(topStave, bottomStave);
            connector.setType(StaveConnector.type.SINGLE_RIGHT);
            connector.setContext(context).draw();
          }
        });

        // Add gap between tracks
        if (trackIndex < trackStaveInfo.length - 1) {
          currentY += LAYOUT.TRACK_GAP;
        }
      });
    });

    // Render pedal markings after all notes are drawn
    if (composition.pedalEvents && composition.pedalEvents.length > 0 && collectedNotes.length > 0) {
      renderPedalMarkings(context, composition.pedalEvents, collectedNotes);
    }

    // Render ties between notes with tieStart/tieEnd flags
    if (collectedNotes.length > 1) {
      renderTies(context, collectedNotes);
    }

    // Render hairpin markings (crescendo/diminuendo)
    if (composition.hairpinEvents && composition.hairpinEvents.length > 0 && collectedNotes.length > 1) {
      renderHairpinMarkings(context, composition.hairpinEvents, collectedNotes);
    }

    // Store collected notes for click detection
    collectedNotesRef.current = collectedNotes;

    // Empty composition - draw empty stave (using first track's clef)
    const firstClef = trackStaveInfo[0]?.clefs[0] ?? 'treble';
    const firstTrackId = composition.tracks[0]?.id ?? '';
    if (measures.length === 0) {
      renderEmptyStave(context, width, timeSignature, keySignature, stavesRef.current, firstClef, firstTrackId);
    }

    // Report rendered note count (excluding rests and tieEnd notes, counting chord notes individually)
    // tieEnd notes are visually rendered but don't produce new sound attacks
    if (onRenderComplete) {
      let notesRendered = 0;
      for (const cn of collectedNotes) {
        if (cn.element.type === 'rest') continue;
        if (cn.element.type === 'chord') {
          // Count each note in the chord
          const chord = cn.element as { type: 'chord'; notes: { pitch: unknown }[] };
          notesRendered += chord.notes.length;
        } else if (cn.element.type === 'note') {
          // Skip tieEnd notes - they don't produce new attacks during playback
          const note = cn.element as { type: 'note'; tieEnd?: boolean };
          if (!note.tieEnd) {
            notesRendered += 1;
          }
        } else {
          notesRendered += 1;
        }
      }
      onRenderComplete(notesRendered);
    }

    // Populate svgRef for export functionality
    if (svgRef && containerRef.current) {
      const svgElement = containerRef.current.querySelector('svg');
      if (svgElement) {
        (svgRef as React.MutableRefObject<SVGElement | null>).current = svgElement;
      }
    }
  }, [composition, width, selectedElementId, selectedTrackId, selectedStaveIndex, onRenderComplete, svgRef]);

  useEffect(() => {
    render();
  }, [render]);

  // Apply playback highlights via direct SVG DOM manipulation (avoids full re-render)
  useEffect(() => {
    if (!containerRef.current) return;
    const notes = collectedNotesRef.current;
    if (notes.length === 0) return;

    for (const cn of notes) {
      const el = cn.element;
      if (!el.id) continue;

      const svgEl = cn.staveNote.getSVGElement();
      if (!svgEl) continue;

      const isAttacking = attackingElementIds?.has(el.id) ?? false;
      const isSustaining = sustainingElementIds?.has(el.id) ?? false;

      if (isAttacking) {
        svgEl.style.fill = ATTACK_COLOR;
        svgEl.style.stroke = ATTACK_COLOR;
      } else if (isSustaining) {
        svgEl.style.fill = SUSTAIN_COLOR;
        svgEl.style.stroke = SUSTAIN_COLOR;
      } else {
        // Reset to default (let VexFlow's inline styles or CSS handle it)
        svgEl.style.fill = '';
        svgEl.style.stroke = '';
      }
    }
  }, [attackingElementIds, sustainingElementIds]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Find which stave and measure was clicked
    const clickedStave = findStaveAtPosition(clickY, stavesRef.current, clickX);

    if (clickedStave) {
      // Notify track/stave selection (always update so stave index tracks correctly)
      if (onTrackSelect) {
        onTrackSelect(clickedStave.trackId, clickedStave.staveIndex);
      }

      // Check if a note was clicked first
      if (onNoteClick && collectedNotesRef.current.length > 0) {
        const clickedNote = findNoteAtPosition(clickX, clickY, collectedNotesRef.current);
        if (clickedNote && clickedNote.element.id) {
          onNoteClick(clickedNote.element.id);
          return;
        }
      }

      // Handle as staff click for adding new notes
      if (onStaffClick) {
        const pitch = getPitchFromClick(clickY, [clickedStave]);
        if (pitch) {
          onStaffClick(pitch, clickedStave.measureIndex);
        }
      }
    }
  }, [onStaffClick, onNoteClick, onTrackSelect, selectedTrackId]);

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

// --- Multi-Track Helper Functions (see also ../rendering/LayoutEngine.ts) ---

/**
 * Get measures for a specific stave index (for multi-stave instruments like piano).
 */
function getStaveMeasures(track: Track, staveIndex: number): { elements: MeasureElement[] }[] | undefined {
  if (track.staves && track.staves[staveIndex]) {
    return track.staves[staveIndex].voices?.[0]?.measures ?? [];
  }
  // For legacy structure, all staves share the same measures
  return undefined;
}

// --- Rendering Helper Functions ---

/**
 * Render a single track's row within a system.
 * This handles clef-aware rendering and track name labels.
 * Returns all staves for use with StaveConnector (brace and barline drawing).
 */
function renderTrackRow(
  context: ReturnType<Renderer['getContext']>,
  measures: { elements: MeasureElement[] }[],
  measureIndices: number[],
  measureWidths: number[],
  rowIndex: number,
  rowY: number,
  clef: ClefType,
  trackId: string,
  trackIndex: number,
  staveIndex: number,
  trackName: string,
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  selectedElementId: string | null | undefined,
  selectedTrackId: string | null | undefined,
  selectedStaveIndex: number | undefined,
  stavesInfo: StaveInfo[],
  collectedNotes: CollectedNote[],
  hasMultipleTracks: boolean,
  tempo?: number,
  tempoEvents?: TempoEvent[],
  pitchRange?: { low: number; high: number }
): Stave[] {
  let x = LAYOUT.MARGIN;
  const beatsPerMeasure = timeSignature.numerator;
  const allStaves: Stave[] = [];

  // Show track name on first measure of first row, first stave only
  const showTrackName = rowIndex === 0 && staveIndex === 0;

  measureIndices.forEach((measureIndex, indexInRow) => {
    const isFirstInRow = indexInRow === 0;
    const isFirstMeasure = rowIndex === 0 && indexInRow === 0;
    const measure = measures[measureIndex];
    const staveWidth = measureWidths[indexInRow];

    const stave = new Stave(x, rowY, staveWidth);

    // Collect all staves for connector drawing
    allStaves.push(stave);

    if (isFirstInRow) {
      // Use the track's clef instead of hardcoded 'treble'
      stave.addClef(clef);
      if (isFirstMeasure && trackIndex === 0 && staveIndex === 0) {
        // Only first track's first stave shows time/key signature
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
      } else if (isFirstMeasure) {
        // Other tracks just show time/key signature (no tempo)
        stave.addTimeSignature(`${timeSignature.numerator}/${timeSignature.denominator}`);
        stave.addKeySignature(keySignatureToVexFlow(keySignature.fifths));
      }
    }

    // Check for tempo change events in this measure (only on first track)
    let tempoChangeText: string | null = null;
    if (trackIndex === 0 && staveIndex === 0 && tempoEvents && tempoEvents.length > 0) {
      const measureStartBeat = measureIndex * beatsPerMeasure;
      const measureEndBeat = measureStartBeat + beatsPerMeasure;

      const tempoEvent = tempoEvents.find(event =>
        event.beat >= measureStartBeat && event.beat < measureEndBeat
      );

      if (tempoEvent) {
        const durationMap: Record<number, string> = {
          1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16',
        };
        const duration = durationMap[timeSignature.denominator] ?? 'q';

        if (tempoEvent.changeType === 'immediate' && tempoEvent.tempo) {
          // New tempo value (e.g., q = 120)
          stave.setTempo({ duration, bpm: tempoEvent.tempo, dots: 0 }, 0);
        } else if (tempoEvent.changeType === 'ritardando') {
          tempoChangeText = 'rit.';
        } else if (tempoEvent.changeType === 'accelerando') {
          tempoChangeText = 'accel.';
        }
      }
    }

    // Draw selection highlight for active stave (before drawing stave)
    const isSelectedTrack = trackId === selectedTrackId;
    const isSelectedStave = isSelectedTrack && staveIndex === (selectedStaveIndex ?? 0);
    if (isSelectedStave) {
      context.save();
      context.setFillStyle('rgba(25, 118, 210, 0.07)');
      const highlightPadding = 5;
      const highlightY = rowY + highlightPadding;
      const highlightHeight = LAYOUT.STAVE_HEIGHT - highlightPadding * 4;
      context.fillRect(x, highlightY, staveWidth, highlightHeight);
      context.restore();
    }

    stave.setContext(context).draw();

    // Store stave info for click detection (with clef for pitch conversion)
    const topLineY = stave.getYForLine(0);
    const bottomLineY = stave.getYForLine(4);
    const lineSpacing = (bottomLineY - topLineY) / 4;
    stavesInfo.push({ topLineY, bottomLineY, lineSpacing, clef, trackId, trackIndex, staveIndex, pitchRange, measureIndex, startX: x, endX: x + staveWidth });

    // Draw track name at start of first system
    if (showTrackName && isFirstInRow) {
      context.save();
      // Draw selection indicator dot for selected track
      if (isSelectedTrack && hasMultipleTracks) {
        context.setFillStyle('#1976d2');
        context.beginPath();
        // @ts-expect-error VexFlow context has arc method
        context.arc(x - 10, rowY + 25, 4, 0, Math.PI * 2);
        context.fill();
      }
      // Draw track name
      context.setFont('Arial', 12, 'normal');
      context.setFillStyle('#000');
      // Position to the left of the clef
      const textX = x - 5;
      const textY = rowY + 25; // Center vertically on stave
      context.fillText(trackName, textX, textY);
      context.restore();
    }

    // Draw tempo change text (rit., accel.) above the actual staff lines
    if (tempoChangeText) {
      context.save();
      context.setFont('Times New Roman', 14, 'italic');
      // Position well above top staff line to avoid collision with triplet brackets
      const textX = x + (isFirstInRow ? 90 : 20);
      const textY = topLineY - 30; // Higher up to avoid triplet bracket collision
      context.fillText(tempoChangeText, textX, textY);
      context.restore();
    }

    // Untouched measures (no data) render as bare staves — no notes, no rests.
    // Real rests only appear when actually present in the measure data.
    if (measure && measure.elements.length > 0) {
      const { staveNotes, flatElements } = renderMeasureNotes(
        context,
        stave,
        measure.elements,
        clef,
        timeSignature,
        keySignature,
        staveWidth,
        isFirstInRow,
        selectedElementId
      );

      const measureStartBeat = measureIndex * beatsPerMeasure;
      let currentBeat = measureStartBeat;

      staveNotes.forEach((staveNote, i) => {
        const el = flatElements[i];
        if (el) {
          collectedNotes.push({
            staveNote,
            element: el,
            globalBeat: currentBeat,
            rowIndex,
          });
          currentBeat += (el.duration.numerator / el.duration.denominator) * beatsPerMeasure;
        }
      });
    }

    x += staveWidth;
  });

  return allStaves;
}

// Rendering helper functions moved to ../rendering/VexFlowRenderer.ts
// Click detection functions moved to ../rendering/ClickDetector.ts
