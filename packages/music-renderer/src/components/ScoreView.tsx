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

  // Get measures from first track/part/voice
  const measures = useMemo((): Measure[] => {
    if (!composition) return [];
    const voice = composition.tracks[0]?.parts[0]?.voices[0];
    return voice?.measures ?? [];
  }, [composition]);

  // Calculate layout for all measures
  const config = useMemo(() => ({
    ...DEFAULT_LAYOUT_CONFIG,
    viewportWidth: width,
    ...layoutConfig,
  }), [width, layoutConfig]);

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
    const elementCount = measures.reduce((sum, m) => sum + m.elements.length, 0);
    return `${ts.numerator}/${ts.denominator}-${ks.fifths}-${measures.length}-${elementCount}-${highlightedElementId ?? 'none'}`;
  }, [composition, measures, highlightedElementId]);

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

  // Draw callback for VexFlow
  const handleDraw = useCallback((context: RenderContext) => {
    if (!composition || measures.length === 0) return;

    // Clear stave refs before render
    staveRefs.current.clear();

    measureLayouts.forEach((layout, index) => {
      const measure = measures[layout.measureIndex];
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

      const stave = renderMeasure(context, measure, {
        x: layout.x,
        y: layout.y,
        width: layout.width,
        clef,
        timeSignature: composition.timeSignature,
        keySignature: composition.keySignature,
        showClef: isFirstOnLine,
        showTimeSignature: isFirstMeasure,
        showKeySignature: isFirstMeasure,
        highlightedElementId,
        // Add tempo for first measure only (rounded to integer for display)
        tempo: isFirstMeasure && composition.tempo ? Math.round(composition.tempo) : undefined,
        beatValue: composition.timeSignature.denominator,
        tempoChangeText,
        tempoChangeValue: tempoChangeValue ? Math.round(tempoChangeValue) : undefined,
      });

      // Store stave reference for this measure (for pitch calculation)
      staveRefs.current.set(layout.measureIndex, stave);
    });

    // Draw pedal markings after all measures are rendered
    drawPedalMarkings(context, composition.pedalEvents, measureLayouts);
  }, [composition, measures, measureLayouts, clef, renderMeasure, highlightedElementId, findTempoEventForMeasure, drawPedalMarkings]);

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
