import { useRef, useEffect, useCallback } from 'react';
import { Renderer, Stave, Voice, Formatter, Accidental, PedalMarking, StaveNote, StaveTie, Tuplet as VFTuplet, StaveHairpin, StaveConnector, Beam } from 'vexflow';
import type { Composition, Pitch, NoteElement, MeasureElement, PedalEvent, TempoEvent, Tuplet, HairpinEvent, Track, ClefType } from 'types';
import { linePositionToPitch, keySignatureToVexFlow } from '../utils/pitchUtils';
import { elementToStaveNote, calculateMeasureWidth, LAYOUT } from '../utils/vexflowRenderer';
import { getInstrument } from 'music-engine';

/** Collected note info for pedal and tie rendering */
interface CollectedNote {
  staveNote: StaveNote;
  element: NoteElement; // Original element for tie detection
  globalBeat: number;   // Cumulative beat position across all measures
  rowIndex: number;     // Which row this note is on (for cross-row filtering)
}

interface StaveInfo {
  topLineY: number;
  bottomLineY: number;
  lineSpacing: number;
  clef: ClefType;      // Track's clef for pitch conversion
  trackId: string;     // Which track this stave belongs to
  trackIndex: number;  // Index of the track
  staveIndex: number;  // Which stave within the track (for multi-stave instruments)
}

interface ScoreViewProps {
  composition: Composition | null;
  width: number;
  /** Set of element IDs to highlight (supports simultaneous notes) */
  highlightedElementIds?: Set<string>;
  selectedElementId?: string | null;
  selectedTrackId?: string | null;
  onStaffClick?: (pitch: Pitch) => void;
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
  highlightedElementIds,
  selectedElementId,
  selectedTrackId,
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

    // Calculate system height: for each track, first stave uses STAVE_HEIGHT,
    // additional staves use GRAND_STAFF_SPACING, plus TRACK_GAP between tracks
    const systemHeight = trackStaveInfo.reduce((sum, trackInfo, idx) => {
      const firstStaveHeight = LAYOUT.STAVE_HEIGHT;
      const additionalStavesHeight = (trackInfo.clefs.length - 1) * LAYOUT.GRAND_STAFF_SPACING;
      const trackGap = idx < trackStaveInfo.length - 1 ? LAYOUT.TRACK_GAP : 0;
      return sum + firstStaveHeight + additionalStavesHeight + trackGap;
    }, 0);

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
            highlightedElementIds,
            selectedElementId,
            selectedTrackId,
            stavesRef.current,
            collectedNotes,
            composition.tempo,
            composition.tempoEvents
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
  }, [composition, width, highlightedElementIds, selectedElementId, selectedTrackId, onRenderComplete, svgRef]);

  useEffect(() => {
    render();
  }, [render]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Find which stave (and thus track) was clicked
    const clickedStave = findStaveAtPosition(clickY, stavesRef.current);

    if (clickedStave) {
      // Notify track selection if different from current
      if (onTrackSelect && clickedStave.trackId !== selectedTrackId) {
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
          onStaffClick(pitch);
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

// --- Multi-Track Helper Functions ---

interface TrackStaveInfo {
  name: string;
  clefs: ClefType[];
}

/**
 * Get stave information for each track (name and clefs).
 */
function getTrackStaveInfo(tracks: Track[]): TrackStaveInfo[] {
  return tracks.map(track => {
    // Get instrument to determine clefs
    const instrument = track.instrumentId ? getInstrument(track.instrumentId) : undefined;

    // Determine clefs from: staves > instrument defaults > fallback treble
    let clefs: ClefType[];
    if (track.staves && track.staves.length > 0) {
      clefs = track.staves.map(s => s.clef);
    } else if (instrument?.defaultClefs && instrument.defaultClefs.length > 0) {
      clefs = instrument.defaultClefs;
    } else {
      clefs = ['treble'];
    }

    return {
      name: track.name,
      clefs,
    };
  });
}

/**
 * Get measures from a track, supporting both legacy parts and new staves structure.
 */
function getTrackMeasures(track: Track): { elements: MeasureElement[] }[] {
  // Try new staves structure first
  if (track.staves && track.staves.length > 0) {
    return track.staves[0]?.voices?.[0]?.measures ?? [];
  }
  // Fall back to legacy parts structure
  if (track.parts && track.parts.length > 0) {
    return track.parts[0]?.voices?.[0]?.measures ?? [];
  }
  return [];
}

/**
 * Get the track with the maximum measure count for row grouping.
 * During multi-track editing, different tracks may have different measure counts.
 * We need to use the maximum to ensure all notes are rendered.
 */
function getMaxMeasuresAcrossTracks(tracks: Track[]): { elements: MeasureElement[] }[] {
  let maxMeasures: { elements: MeasureElement[] }[] = [];

  for (const track of tracks) {
    const trackMeasures = getTrackMeasures(track);
    if (trackMeasures.length > maxMeasures.length) {
      maxMeasures = trackMeasures;
    }
  }

  return maxMeasures;
}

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

// --- General Helper Functions ---

/** Row info with measure indices and stretched widths */
interface RowInfo {
  measureIndices: number[];
  measureWidths: number[];
}

function groupMeasuresIntoRows(
  measures: { elements: MeasureElement[] }[],
  availableWidth: number
): RowInfo[] {
  const rows: RowInfo[] = [];
  let currentRow: number[] = [];
  let currentRowWidths: number[] = [];
  let currentRowWidth = LAYOUT.MARGIN;

  const numMeasures = Math.max(1, measures.length);
  const usableWidth = availableWidth - LAYOUT.MARGIN * 2;

  // Fixed 4-measures-per-row layout (professional engraving style)
  for (let i = 0; i < numMeasures; i++) {
    const isFirstInRow = currentRow.length === 0;
    const elements = measures[i]?.elements ?? [];
    const measureWidth = calculateMeasureWidth(elements, isFirstInRow, availableWidth);

    if (currentRowWidth + measureWidth > availableWidth - LAYOUT.MARGIN && currentRow.length > 0) {
      // Finalize current row with justified widths
      rows.push(justifyRow(currentRow, currentRowWidths, usableWidth));
      currentRow = [i];
      const firstWidth = calculateMeasureWidth(elements, true, availableWidth);
      currentRowWidths = [firstWidth];
      currentRowWidth = LAYOUT.MARGIN + firstWidth;
    } else {
      currentRow.push(i);
      currentRowWidths.push(measureWidth);
      currentRowWidth += measureWidth;
    }
  }

  if (currentRow.length > 0) {
    // Don't justify the last row if it's less than 60% full
    const contentWidth = currentRowWidths.reduce((a, b) => a + b, 0);
    if (contentWidth / usableWidth >= 0.6) {
      rows.push(justifyRow(currentRow, currentRowWidths, usableWidth));
    } else {
      rows.push({ measureIndices: currentRow, measureWidths: currentRowWidths });
    }
  }

  return rows;
}

/**
 * Justify a row by stretching measure widths to fill available width.
 */
function justifyRow(
  measureIndices: number[],
  measureWidths: number[],
  availableWidth: number
): RowInfo {
  const contentWidth = measureWidths.reduce((a, b) => a + b, 0);
  const stretchFactor = availableWidth / contentWidth;

  // Apply stretch factor to each measure width
  const stretchedWidths = measureWidths.map(w => Math.floor(w * stretchFactor));

  // Distribute any remaining pixels to avoid rounding gaps
  const totalStretched = stretchedWidths.reduce((a, b) => a + b, 0);
  let remainder = availableWidth - totalStretched;
  for (let i = 0; i < stretchedWidths.length && remainder > 0; i++) {
    stretchedWidths[i]++;
    remainder--;
  }

  return { measureIndices, measureWidths: stretchedWidths };
}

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
  highlightedElementIds: Set<string> | undefined,
  selectedElementId: string | null | undefined,
  selectedTrackId: string | null | undefined,
  stavesInfo: StaveInfo[],
  collectedNotes: CollectedNote[],
  tempo?: number,
  tempoEvents?: TempoEvent[]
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

    // Draw selection highlight for selected track (before drawing stave)
    const isSelectedTrack = trackId === selectedTrackId;
    if (isSelectedTrack) {
      context.save();
      context.setFillStyle('rgba(25, 118, 210, 0.08)'); // Light blue
      const highlightPadding = 5;
      // Calculate highlight rectangle based on stave position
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
    stavesInfo.push({ topLineY, bottomLineY, lineSpacing, clef, trackId, trackIndex, staveIndex });

    // Draw track name at start of first system
    if (showTrackName && isFirstInRow) {
      context.save();
      // Draw selection indicator dot for selected track
      if (isSelectedTrack) {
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

    // Render notes and collect them for pedal rendering
    if (measure && measure.elements.length > 0) {
      const { staveNotes, flatElements } = renderMeasureNotes(
        context,
        stave,
        measure.elements,
        clef,  // Pass clef for note rendering
        timeSignature,
        keySignature,
        staveWidth,
        isFirstInRow,
        highlightedElementIds,
        selectedElementId
      );

      // Calculate beat position for each note in this measure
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
          // Advance beat by note duration
          currentBeat += (el.duration.numerator / el.duration.denominator) * beatsPerMeasure;
        }
      });
    }

    x += staveWidth;
  });

  return allStaves;
}

function renderMeasureNotes(
  context: ReturnType<Renderer['getContext']>,
  stave: Stave,
  elements: MeasureElement[],
  clef: ClefType,
  timeSignature: { numerator: number; denominator: number },
  keySignature: { fifths: number },
  staveWidth: number,
  isFirstInRow: boolean,
  highlightedElementIds: Set<string> | undefined,
  selectedElementId: string | null | undefined
): { staveNotes: StaveNote[]; flatElements: NoteElement[] } {
  const voice = new Voice({
    numBeats: timeSignature.numerator,
    beatValue: timeSignature.denominator,
  });
  voice.setMode(Voice.Mode.SOFT);

  const staveNotes: StaveNote[] = [];
  const flatElements: NoteElement[] = []; // Flattened elements including tuplet contents
  const vfTuplets: VFTuplet[] = [];

  for (const el of elements) {
    if (el.type === 'tuplet') {
      // Convert each element in the tuplet to a StaveNote
      const tuplet = el as Tuplet;
      const tupletNotes: StaveNote[] = [];

      for (const tupletEl of tuplet.elements) {
        const staveNote = elementToStaveNote(tupletEl, clef, highlightedElementIds, selectedElementId);
        staveNotes.push(staveNote);
        tupletNotes.push(staveNote);
        flatElements.push(tupletEl);
      }

      // Create VexFlow Tuplet wrapper
      const vfTuplet = new VFTuplet(tupletNotes, {
        numNotes: tuplet.ratio.actual,       // e.g., 3 for triplet
        notesOccupied: tuplet.ratio.normal,  // e.g., 2 for triplet
        bracketed: tuplet.bracket ?? true,
      });
      vfTuplets.push(vfTuplet);
    } else {
      // Regular note/rest/chord
      const staveNote = elementToStaveNote(el, clef, highlightedElementIds, selectedElementId);
      staveNotes.push(staveNote);
      flatElements.push(el);
    }
  }

  voice.addTickables(staveNotes);

  Accidental.applyAccidentals([voice], keySignatureToVexFlow(keySignature.fifths));

  // Reserve space for: clef/gap on left, barline padding on right
  // The right padding (20px) prevents notes from overflowing past the barline
  const leftPadding = isFirstInRow ? LAYOUT.CLEF_WIDTH : 30;
  const rightPadding = 20;
  const formattingWidth = staveWidth - leftPadding - rightPadding;
  new Formatter().joinVoices([voice]).format([voice], formattingWidth);
  voice.draw(context, stave);

  // Generate and draw beams for eighth notes and shorter
  // Filter to only beamable notes (not rests, not whole/half/quarter notes)
  const beamableNotes = staveNotes.filter(note => {
    const duration = note.getDuration();
    // Beamable durations: 8, 16, 32, 64 (and their dotted variants like 8d, 16d)
    // Not beamable: w (whole), h (half), q (quarter), and rests (wr, hr, qr, 8r, etc.)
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
      // Beaming can fail for edge cases (e.g., single note) - silently continue
    }
  }

  // Draw tuplet brackets after voice is drawn
  for (const vfTuplet of vfTuplets) {
    vfTuplet.setContext(context).draw();
  }

  return { staveNotes, flatElements };
}

function renderEmptyStave(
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

function renderPedalMarkings(
  context: ReturnType<Renderer['getContext']>,
  pedalEvents: PedalEvent[],
  collectedNotes: CollectedNote[]
): void {
  // Find the closest note to a given beat position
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

  // Create and draw pedal markings
  pedalEvents.forEach(event => {
    const startNoteInfo = findNoteAtBeat(event.startBeat);
    const endNoteInfo = findNoteAtBeat(event.endBeat, startNoteInfo?.rowIndex);

    // Skip pedals that span multiple rows or have invalid notes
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

    // Use smaller font
    pedalMarking.setFont('Bravura,Academico', 16);

    pedalMarking.setContext(context).draw();
  });
}

function renderTies(
  context: ReturnType<Renderer['getContext']>,
  collectedNotes: CollectedNote[]
): void {
  // Find consecutive notes where one has tieStart and next has tieEnd
  for (let i = 0; i < collectedNotes.length - 1; i++) {
    const current = collectedNotes[i];
    const next = collectedNotes[i + 1];

    // Skip rests
    if (current.element.type === 'rest' || next.element.type === 'rest') continue;

    // Check for tie connection (only notes can have ties, not chords or rests)
    const currentNote = current.element;
    const nextNote = next.element;

    if (currentNote.type === 'note' && nextNote.type === 'note' &&
        currentNote.tieStart && nextNote.tieEnd) {
      // Verify staveNotes exist before creating tie
      if (!current.staveNote || !next.staveNote) {
        console.warn('Tie notes missing staveNote - skipping tie');
        continue;
      }

      // Create tie between these notes (VexFlow 5 uses camelCase)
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

function renderHairpinMarkings(
  context: ReturnType<Renderer['getContext']>,
  hairpinEvents: HairpinEvent[],
  collectedNotes: CollectedNote[]
): void {
  // Find the closest note at or after a given beat position
  const findNoteAtOrAfterBeat = (targetBeat: number): CollectedNote | null => {
    let closestNote: CollectedNote | null = null;
    let closestDiff = Infinity;

    for (const note of collectedNotes) {
      // Only consider notes at or after target beat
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

  // Find the closest note at or before a given beat position
  const findNoteAtOrBeforeBeat = (targetBeat: number): CollectedNote | null => {
    let closestNote: CollectedNote | null = null;
    let closestDiff = Infinity;

    for (const note of collectedNotes) {
      // Only consider notes at or before target beat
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

  // Create and draw hairpin markings
  hairpinEvents.forEach(event => {
    const startNoteInfo = findNoteAtOrAfterBeat(event.startBeat);
    const endNoteInfo = findNoteAtOrBeforeBeat(event.endBeat);

    // Skip if we can't find valid notes
    if (!startNoteInfo || !endNoteInfo) return;

    // Skip hairpins that span multiple rows (causes visual disconnection)
    if (startNoteInfo.rowIndex !== endNoteInfo.rowIndex) return;

    // Ensure start is before end
    if (startNoteInfo.globalBeat >= endNoteInfo.globalBeat) return;

    const startNote = startNoteInfo.staveNote;
    const endNote = endNoteInfo.staveNote;

    // Create the hairpin using VexFlow's StaveHairpin
    const hairpinType = event.direction === 'crescendo'
      ? StaveHairpin.type.CRESC
      : StaveHairpin.type.DECRESC;

    const hairpin = new StaveHairpin(
      { firstNote: startNote, lastNote: endNote },
      hairpinType
    );

    // Position below the staff (1 = below)
    hairpin.setPosition(1);

    // Set render options for proper sizing - increased yShift for better spacing
    hairpin.setRenderOptions({
      leftShiftPx: 0,
      rightShiftPx: 0,
      height: 10,
      yShift: 30, // Increased from 20 - more clearance for dynamics
    });

    hairpin.setContext(context).draw();
  });
}

/**
 * Find which stave the click Y position is within.
 * Returns the stave info including trackId and staveIndex.
 */
function findStaveAtPosition(clickY: number, staves: StaveInfo[]): StaveInfo | null {
  for (const stave of staves) {
    const topBound = stave.topLineY - stave.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    const bottomBound = stave.bottomLineY + stave.lineSpacing * LAYOUT.LEDGER_LINE_RANGE;
    if (clickY >= topBound && clickY <= bottomBound) {
      return stave;
    }
  }
  return null;
}

function findNoteAtPosition(clickX: number, clickY: number, notes: CollectedNote[]): CollectedNote | null {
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

  // Use the stave's clef for pitch conversion
  return linePositionToPitch(linePosition, stave.clef);
}
