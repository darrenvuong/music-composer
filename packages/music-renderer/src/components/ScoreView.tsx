import React, { useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import type { RenderContext, Stave } from 'vexflow';
import type { Composition, Measure, Duration } from 'types';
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

// Import from vexflow-react-native-svg
let VexFlowScore: React.ComponentType<{
  width: number;
  height: number;
  onDraw: (context: RenderContext) => void;
  onElementPress?: (elementId: string) => void;
}>;

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const vexflowRN = require('vexflow-react-native-svg');
  VexFlowScore = vexflowRN.VexFlowScore || vexflowRN.default;
} catch {
  VexFlowScore = () => <View />;
}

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

  // Draw callback for VexFlow
  const handleDraw = useCallback((context: RenderContext) => {
    if (!composition || measures.length === 0) return;

    // Clear stave refs before render
    staveRefs.current.clear();

    measureLayouts.forEach((layout, index) => {
      const measure = measures[layout.measureIndex];
      const isFirstOnLine = index === 0 || measureLayouts[index - 1].lineIndex !== layout.lineIndex;
      const isFirstMeasure = index === 0;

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
      });

      // Store stave reference for this measure (for pitch calculation)
      staveRefs.current.set(layout.measureIndex, stave);
    });
  }, [composition, measures, measureLayouts, clef, renderMeasure]);

  // Handle element press
  const handleElementPress = useCallback((elementId: string) => {
    onElementPress?.(elementId, '');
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
