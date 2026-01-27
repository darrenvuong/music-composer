import React, { useCallback, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import type { RenderContext } from 'vexflow';
import type { Composition, Measure, Voice as VoiceType } from 'types';
import { useVexFlowRenderer } from '../hooks/useVexFlowRenderer';
import {
  calculateStaffLayout,
  MeasureLayout,
  StaffLayoutConfig,
  DEFAULT_LAYOUT_CONFIG,
} from '../utils/measureLayout';

// Import from vexflow-react-native-svg - using dynamic import pattern
// Note: actual import depends on how the package exports
let VexFlowScore: React.ComponentType<{
  width: number;
  height: number;
  onDraw: (context: RenderContext) => void;
  onElementPress?: (elementId: string) => void;
}>;

// Try to import vexflow-react-native-svg
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const vexflowRN = require('vexflow-react-native-svg');
  VexFlowScore = vexflowRN.VexFlowScore || vexflowRN.default;
} catch {
  // Fallback for web or when package not available
  // Note: fallback doesn't render anything since vexflow-react-native-svg is required
  VexFlowScore = () => <View />;
}

interface ScoreViewProps {
  /** Composition to render */
  composition: Composition | null;
  /** Width of the score view */
  width: number;
  /** Optional layout configuration */
  layoutConfig?: Partial<StaffLayoutConfig>;
  /** Called when a note element is pressed */
  onElementPress?: (elementId: string, measureId: string) => void;
  /** Clef to use for rendering */
  clef?: 'treble' | 'bass';
}

/**
 * Main score rendering component.
 * Renders a Composition using VexFlow with automatic measure layout.
 *
 * NOTE: This component uses vexflow-react-native-svg and only works in
 * React Native environments. Web support requires a different implementation.
 */
export function ScoreView({
  composition,
  width,
  layoutConfig = {},
  onElementPress,
  clef = 'treble',
}: ScoreViewProps) {
  const { renderMeasure } = useVexFlowRenderer();

  // Get measures from first track/part/voice (simplified for basic editing)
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

  // Calculate total height based on number of lines
  const totalHeight = useMemo(() => {
    if (measureLayouts.length === 0) return 150;
    const maxLine = Math.max(...measureLayouts.map(l => l.lineIndex));
    return (maxLine + 1) * config.lineSpacing + 50; // Extra padding at bottom
  }, [measureLayouts, config.lineSpacing]);

  // Draw callback for VexFlow
  const handleDraw = useCallback((context: RenderContext) => {
    if (!composition || measures.length === 0) return;

    measureLayouts.forEach((layout, index) => {
      const measure = measures[layout.measureIndex];
      const isFirstOnLine = index === 0 || measureLayouts[index - 1].lineIndex !== layout.lineIndex;
      const isFirstMeasure = index === 0;

      renderMeasure(context, measure, {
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
    });
  }, [composition, measures, measureLayouts, clef, renderMeasure]);

  // Handle element press
  const handleElementPress = useCallback((elementId: string) => {
    // Parse element ID to extract measure info
    // VexFlow element IDs are assigned during rendering
    // For now, just forward the ID
    onElementPress?.(elementId, '');
  }, [onElementPress]);

  if (!composition) {
    return (
      <View style={[styles.container, { width, height: 150 }]}>
        {/* Empty state - could show placeholder */}
      </View>
    );
  }

  return (
    <View style={[styles.container, { width, height: totalHeight }]}>
      <VexFlowScore
        width={width}
        height={totalHeight}
        onDraw={handleDraw}
        onElementPress={handleElementPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
  },
});
