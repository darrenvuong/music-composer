import React, { useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import type { RenderContext } from 'vexflow';
import type { Measure, TimeSignature, KeySignature } from 'types';
import { useVexFlowRenderer, RenderMeasureOptions } from '../hooks/useVexFlowRenderer';

// Same dynamic import pattern for VexFlowScore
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
  // Fallback for web or when package not available
  VexFlowScore = () => <View />;
}

interface MeasureViewProps {
  /** Measure to render */
  measure: Measure;
  /** Width of the measure */
  width: number;
  /** Height of the measure view */
  height?: number;
  /** Time signature for beat division */
  timeSignature: TimeSignature;
  /** Key signature for accidentals */
  keySignature?: KeySignature;
  /** Clef type */
  clef?: 'treble' | 'bass';
  /** Whether to show clef */
  showClef?: boolean;
  /** Whether to show time signature */
  showTimeSignature?: boolean;
  /** Whether to show key signature */
  showKeySignature?: boolean;
  /** Called when element is pressed */
  onElementPress?: (elementId: string) => void;
}

/**
 * Single measure rendering component.
 * Useful for isolated measure display or testing.
 */
export function MeasureView({
  measure,
  width,
  height = 120,
  timeSignature,
  keySignature,
  clef = 'treble',
  showClef = true,
  showTimeSignature = true,
  showKeySignature = true,
  onElementPress,
}: MeasureViewProps) {
  const { renderMeasure } = useVexFlowRenderer();

  const handleDraw = useCallback((context: RenderContext) => {
    const options: RenderMeasureOptions = {
      x: 10,
      y: 20,
      width: width - 20,
      clef,
      timeSignature,
      keySignature,
      showClef,
      showTimeSignature,
      showKeySignature,
    };

    renderMeasure(context, measure, options);
  }, [measure, width, clef, timeSignature, keySignature, showClef, showTimeSignature, showKeySignature, renderMeasure]);

  return (
    <View style={[styles.container, { width, height }]}>
      <VexFlowScore
        width={width}
        height={height}
        onDraw={handleDraw}
        onElementPress={onElementPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
  },
});
