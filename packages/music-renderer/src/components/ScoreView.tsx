import { useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { Renderer } from 'vexflow';
import type { RenderContext, Stave } from 'vexflow';
import type { Composition, Measure, Duration, TempoEvent, PedalEvent } from 'types';
import { useVexFlowRenderer } from '../hooks/useVexFlowRenderer';
import { useTouchToNote, NotePlacementEvent } from '../hooks/useTouchToNote';
import type { CursorState, CursorActions } from '../hooks/useCursor';
import { Cursor } from './Cursor';
import {
  calculateStaffLayout,
  MeasureLayout,
  StaffLayoutConfig,
  DEFAULT_LAYOUT_CONFIG,
} from '../utils/measureLayout';

/**
 * Web-compatible VexFlow rendering component.
 * Uses VexFlow's built-in SVG renderer on web.
 */
function WebVexFlowScore({
  width,
  height,
  onDraw,
}: {
  width: number;
  height: number;
  onDraw: (context: RenderContext) => void;
  onElementPress?: (elementId: string | undefined, className?: string) => void;
}) {
  const containerRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;

    // Clear previous content
    node.innerHTML = '';

    // Create VexFlow renderer
    const renderer = new Renderer(node, Renderer.Backends.SVG);
    renderer.resize(width, height);

    // Get context and draw
    const context = renderer.getContext();
    // Draw white background
    context.setFillStyle('#fff');
    context.fillRect(0, 0, width, height);
    // Reset to black for note rendering
    context.setFillStyle('#000');
    onDraw(context);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, onDraw]);

  // Web-specific: render a div that VexFlow will populate
  return (
    <View style={{ width, height }}>
      <div ref={containerRef} style={{ width, height }} />
    </View>
  );
}

// Platform-specific VexFlow component
// For native, we use the VexFlowScore from vexflow-react-native-svg which handles clearing internally
const VexFlowScore = Platform.OS === 'web' ? WebVexFlowScore : (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const vexflowRN = require('vexflow-react-native-svg');
    // The VexFlowScore component handles its own context management
    return vexflowRN.VexFlowScore;
  } catch {
    // Fallback: empty view (native without vexflow-react-native-svg)
    return ({ width, height }: { width: number; height: number }) => (
      <View style={{ width, height, backgroundColor: '#f0f0f0' }} />
    );
  }
})();

interface ScoreViewProps {
  /** Composition to render */
  composition: Composition | null;
  /** Width of the score view */
  width: number;
  /** Optional layout configuration */
  layoutConfig?: Partial<StaffLayoutConfig>;
  /** Clef to use for rendering */
  clef?: 'treble' | 'bass';

  // Input state (controlled by parent)
  /** Currently selected duration for new notes */
  selectedDuration: Duration;
  /** Whether in rest mode (placing rests instead of notes) */
  isRestMode?: boolean;
  /** Whether input is disabled */
  inputDisabled?: boolean;

  // Cursor (controlled by parent - REQUIRED for proper measure creation)
  /** External cursor state */
  cursor: CursorState;
  /** External cursor actions */
  cursorActions: CursorActions;

  // Playback highlighting
  /** Element ID to highlight (currently playing note) */
  highlightedElementId?: string | null;

  // Callbacks
  /** Called when user places a note/rest */
  onNotePlacement?: (event: NotePlacementEvent, duration: Duration) => void;
  /** Called when a rendered element is pressed */
  onElementPress?: (elementId: string, measureId: string) => void;
}

/**
 * Main score rendering component with gesture handling.
 * Renders a Composition using VexFlow and accepts touch input for note placement.
 *
 * IMPORTANT: cursor and cursorActions MUST be passed from parent.
 * ScoreView does NOT manage cursor internally - the parent (NotationEditor)
 * owns cursor state and handles measure creation via onNeedNewMeasure callback.
 */
export function ScoreView({
  composition,
  width,
  layoutConfig = {},
  clef = 'treble',
  selectedDuration,
  isRestMode = false,
  inputDisabled = false,
  cursor,
  cursorActions,
  highlightedElementId,
  onNotePlacement,
  onElementPress,
}: ScoreViewProps) {
  const { renderMeasure } = useVexFlowRenderer();

  // Map to store ALL rendered staves by measureIndex
  // This allows useTouchToNote to get pitch for ANY tapped measure
  const staveRefs = useRef<Map<number, Stave>>(new Map());

  // Get staves from first track (supports grand staff for piano)
  // Falls back to parts for legacy compositions
  const trackStaves = useMemo(() => {
    if (!composition) return [];
    const track = composition.tracks[0];
    if (track?.staves && track.staves.length > 0) {
      return track.staves;
    }
    // Legacy fallback: convert parts to stave-like structure
    if (track?.parts && track.parts.length > 0) {
      return track.parts.map(part => ({
        clef: 'treble' as const,
        voices: part.voices,
      }));
    }
    return [];
  }, [composition]);

  // Get measures from first stave (used for layout calculation)
  // For grand staff, treble and bass staves have the same number of measures
  const measures = useMemo((): Measure[] => {
    if (trackStaves.length === 0) return [];
    return trackStaves[0]?.voices[0]?.measures ?? [];
  }, [trackStaves]);

  // Calculate layout for all measures
  // For grand staff (2 staves), we need more vertical space per system
  const staveCount = trackStaves.length;
  // Extra vertical space between systems (lines) when we have grand staff
  const systemSpacingForGrandStaff = staveCount > 1 ? 120 : 0;

  const config = useMemo(() => ({
    ...DEFAULT_LAYOUT_CONFIG,
    viewportWidth: width,
    // Increase line spacing when we have multiple staves (grand staff)
    lineSpacing: DEFAULT_LAYOUT_CONFIG.lineSpacing + systemSpacingForGrandStaff,
    ...layoutConfig,
  }), [width, layoutConfig, systemSpacingForGrandStaff]);

  const measureLayouts = useMemo(
    () => calculateStaffLayout(measures, config),
    [measures, config]
  );

  // Handle note placement
  const handleNotePlacement = useCallback((event: NotePlacementEvent) => {
    if (onNotePlacement) {
      onNotePlacement(event, selectedDuration);
    }
    // Advance cursor after placement
    cursorActions.advanceCursor(selectedDuration);
  }, [onNotePlacement, selectedDuration, cursorActions]);

  // Touch-to-note gesture handling
  const { gesture } = useTouchToNote({
    measureLayouts,
    staveRefs, // Pass Map of ALL staves
    cursorMeasureIndex: cursor.measureIndex,
    cursorBeatPosition: cursor.beatPosition,
    clef,
    isRestMode,
    onNotePlacement: handleNotePlacement,
    disabled: inputDisabled || !composition,
  });

  // Calculate total height
  const totalHeight = useMemo(() => {
    if (measureLayouts.length === 0) return 150;
    const maxLine = Math.max(...measureLayouts.map(l => l.lineIndex));
    return (maxLine + 1) * config.lineSpacing + 50;
  }, [measureLayouts, config.lineSpacing]);

  // Create stable render key that changes when composition content or highlight changes
  const renderKey = useMemo(() => {
    if (!composition) return 'empty';
    const ts = composition.timeSignature;
    const ks = composition.keySignature;
    // Count elements from all staves
    const elementCount = trackStaves.reduce((total, stave) => {
      const staveMeasures = stave.voices[0]?.measures ?? [];
      return total + staveMeasures.reduce((sum, m) => sum + m.elements.length, 0);
    }, 0);
    return `${ts.numerator}/${ts.denominator}-${ks.fifths}-${measures.length}-${trackStaves.length}-${elementCount}-${highlightedElementId ?? 'none'}`;
  }, [composition, measures, trackStaves, highlightedElementId]);

  // Helper to find tempo event for a measure
  const findTempoEventForMeasure = useCallback((measureIndex: number, tempoEvents: TempoEvent[] | undefined) => {
    if (!tempoEvents || tempoEvents.length === 0 || !composition) return null;

    // Calculate beat range for this measure
    const beatsPerMeasure = composition.timeSignature.numerator;
    const measureStartBeat = measureIndex * beatsPerMeasure;
    const measureEndBeat = measureStartBeat + beatsPerMeasure;

    // Find tempo event that starts within this measure
    return tempoEvents.find(event =>
      event.beat >= measureStartBeat && event.beat < measureEndBeat
    ) ?? null;
  }, [composition]);

  // Helper to calculate x-position for a beat within the score
  const beatToXPosition = useCallback((beat: number, layouts: MeasureLayout[]) => {
    if (!composition || layouts.length === 0) return null;

    const beatsPerMeasure = composition.timeSignature.numerator;
    const measureIndex = Math.floor(beat / beatsPerMeasure);
    const beatInMeasure = beat % beatsPerMeasure;

    // Find the layout for this measure
    const layout = layouts.find(l => l.measureIndex === measureIndex);
    if (!layout) return null;

    // Calculate x position within measure (approximate - uses linear interpolation)
    // Leave some margin for clef/time signature on first measures
    const noteAreaStart = layout.x + 40; // Approximate start of note area
    const noteAreaWidth = layout.width - 50; // Approximate note area width
    const xInMeasure = (beatInMeasure / beatsPerMeasure) * noteAreaWidth;

    return {
      x: noteAreaStart + xInMeasure,
      y: layout.y,
      lineIndex: layout.lineIndex,
    };
  }, [composition]);

  // Helper to draw pedal markings
  const drawPedalMarkings = useCallback((
    context: RenderContext,
    pedalEvents: PedalEvent[] | undefined,
    layouts: MeasureLayout[]
  ) => {
    if (!pedalEvents || pedalEvents.length === 0) return;

    // Set up font for pedal text
    context.setFont('Times New Roman', 12, 'italic');

    for (const pedal of pedalEvents) {
      // Only render sustain pedals (most common, others are rare)
      if (pedal.pedalType !== 'sustain') continue;

      const startPos = beatToXPosition(pedal.startBeat, layouts);
      const endPos = beatToXPosition(pedal.endBeat, layouts);

      if (!startPos || !endPos) continue;

      // Pedal markings go below the staff (staff height is ~40px, add offset)
      const pedalY = startPos.y + 75;

      // Draw "Ped." at start
      context.fillText('Ped.', startPos.x, pedalY);

      // Draw "*" at end (only if on same line)
      if (startPos.lineIndex === endPos.lineIndex) {
        context.fillText('*', endPos.x, pedalY);

        // Draw line connecting them
        context.beginPath();
        context.moveTo(startPos.x + 25, pedalY - 5); // After "Ped."
        context.lineTo(endPos.x - 5, pedalY - 5);    // Before "*"
        context.stroke();
      } else {
        // Cross-line pedal: draw to end of line, then from start of next
        // For simplicity, just draw the marks without connecting line
        context.fillText('*', endPos.x, endPos.y + 75);
      }
    }
  }, [beatToXPosition]);

  // Spacing between staves in a grand staff (treble to bass)
  // This is the y-offset from treble stave y position to bass stave y position
  // VexFlow staves are ~40px tall, so 80 gives ~40px visible gap between them
  const GRAND_STAFF_STAVE_SPACING = 80;

  // Draw callback for VexFlow
  const handleDraw = useCallback((context: RenderContext) => {
    if (!composition || measures.length === 0) return;

    // Clear stave refs before render
    staveRefs.current.clear();

    measureLayouts.forEach((layout, index) => {
      const isFirstOnLine = index === 0 || measureLayouts[index - 1].lineIndex !== layout.lineIndex;
      const isFirstMeasure = index === 0;

      // Check for tempo change in this measure
      const tempoEvent = findTempoEventForMeasure(layout.measureIndex, composition.tempoEvents);
      let tempoChangeText: string | undefined;
      let tempoChangeValue: number | undefined;

      if (tempoEvent) {
        switch (tempoEvent.changeType) {
          case 'ritardando':
            tempoChangeText = 'rit.';
            break;
          case 'accelerando':
            tempoChangeText = 'accel.';
            break;
          case 'immediate':
            tempoChangeValue = tempoEvent.tempo;
            break;
          case 'fermata':
            // Fermata is handled via articulations on notes
            break;
        }
      }

      // Render each stave in the track (supports grand staff for piano)
      trackStaves.forEach((staveData, staveIndex) => {
        const staveMeasures = staveData.voices[0]?.measures ?? [];
        const measure = staveMeasures[layout.measureIndex];
        if (!measure) return;

        // Calculate y offset for this stave (bass stave goes below treble)
        const staveY = layout.y + (staveIndex * GRAND_STAFF_STAVE_SPACING);

        // Determine clef for this stave (only treble/bass supported for rendering)
        const rawClef = staveData.clef ?? (staveIndex === 0 ? 'treble' : 'bass');
        const staveClef: 'treble' | 'bass' = rawClef === 'treble' || rawClef === 'bass' ? rawClef : 'treble';

        const renderedStave = renderMeasure(context, measure, {
          x: layout.x,
          y: staveY,
          width: layout.width,
          clef: staveClef,
          timeSignature: composition.timeSignature,
          keySignature: composition.keySignature,
          showClef: isFirstOnLine,
          showTimeSignature: isFirstMeasure && staveIndex === 0, // Only show on first stave
          showKeySignature: isFirstMeasure,
          highlightedElementId,
          // Add tempo for first measure only (rounded to integer for display)
          tempo: isFirstMeasure && staveIndex === 0 && composition.tempo ? Math.round(composition.tempo) : undefined,
          beatValue: composition.timeSignature.denominator,
          tempoChangeText: staveIndex === 0 ? tempoChangeText : undefined, // Only on treble
          tempoChangeValue: staveIndex === 0 ? (tempoChangeValue ? Math.round(tempoChangeValue) : undefined) : undefined,
        });

        // Store the first (treble) stave reference for touch-to-note (for pitch calculation)
        if (staveIndex === 0) {
          staveRefs.current.set(layout.measureIndex, renderedStave);
        }
      });
    });

    // Draw pedal markings after all measures are rendered
    drawPedalMarkings(context, composition.pedalEvents, measureLayouts);
  }, [composition, measures, measureLayouts, trackStaves, renderMeasure, highlightedElementId, findTempoEventForMeasure, drawPedalMarkings]);

  // Handle element press (native version receives more args)
  const handleElementPress = useCallback((elementId: string | undefined, _className?: string) => {
    if (elementId) {
      onElementPress?.(elementId, '');
    }
  }, [onElementPress]);

  if (!composition) {
    return (
      <View style={[styles.container, { width, height: 150 }]} />
    );
  }

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.container, { width, height: totalHeight }]}>
        <VexFlowScore
          key={renderKey}
          width={width}
          height={totalHeight}
          onDraw={handleDraw}
          onElementPress={handleElementPress}
        />
        <Cursor
          cursor={cursor}
          timeSignature={composition.timeSignature}
          measureLayouts={measureLayouts}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    position: 'relative',
  },
});
