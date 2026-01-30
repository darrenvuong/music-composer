import { useCallback, useRef } from 'react';
import { Stave, Formatter, Accidental } from 'vexflow';
import type { RenderContext } from 'vexflow';
import type { Measure, TimeSignature, KeySignature } from 'types';
import {
  measureToVoice,
  timeSignatureToVexFlow,
  keySignatureToVexFlow,
} from '../utils/dataToVexFlow';

export interface RenderMeasureOptions {
  x: number;
  y: number;
  width: number;
  clef: 'treble' | 'bass';
  timeSignature?: TimeSignature;
  keySignature?: KeySignature;
  showClef?: boolean;
  showTimeSignature?: boolean;
  showKeySignature?: boolean;
  highlightedElementId?: string | null;
  /** Tempo BPM for first measure */
  tempo?: number;
  /** Time signature denominator for beat value */
  beatValue?: number;
  /** Tempo change text (e.g., "rit.", "accel.") to display above staff */
  tempoChangeText?: string;
  /** New tempo value for tempo change (shown as ♩ = X) */
  tempoChangeValue?: number;
}

export interface UseVexFlowRendererResult {
  renderMeasure: (
    context: RenderContext,
    measure: Measure,
    options: RenderMeasureOptions
  ) => Stave;
  clearContext: (context: RenderContext, width: number, height: number) => void;
}

/**
 * Hook providing VexFlow rendering utilities.
 * Handles measure rendering with proper clef, time signature, and key signature.
 */
export function useVexFlowRenderer(): UseVexFlowRendererResult {
  // Track last rendered stave for coordinate calculations
  const lastStaveRef = useRef<Stave | null>(null);

  /**
   * Render a single measure to the VexFlow context.
   */
  const renderMeasure = useCallback((
    context: RenderContext,
    measure: Measure,
    options: RenderMeasureOptions
  ): Stave => {
    const {
      x,
      y,
      width,
      clef,
      timeSignature,
      keySignature,
      showClef = true,
      showTimeSignature = false,
      showKeySignature = false,
      highlightedElementId,
    } = options;

    // Create stave (staff lines)
    const stave = new Stave(x, y, width);

    // Add clef to first measure of line
    if (showClef) {
      stave.addClef(clef);
    }

    // Add time signature (usually first measure only)
    if (showTimeSignature && timeSignature) {
      stave.addTimeSignature(timeSignatureToVexFlow(timeSignature));
    }

    // Add key signature
    if (showKeySignature && keySignature) {
      stave.addKeySignature(keySignatureToVexFlow(keySignature.fifths));
    }

    // Add tempo marking (first measure only, along with time/key signature)
    if (options.tempo && showTimeSignature) {
      // Map beat duration to VexFlow duration string
      const durationMap: Record<number, string> = {
        1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16',
      };
      const duration = durationMap[options.beatValue ?? 4] ?? 'q';
      stave.setTempo({ duration, bpm: options.tempo, dots: 0 }, -30);
    }

    // Add tempo change marking (rit., accel., or new tempo)
    if (options.tempoChangeValue) {
      // Show new tempo value
      const durationMap: Record<number, string> = {
        1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16',
      };
      const duration = durationMap[options.beatValue ?? 4] ?? 'q';
      stave.setTempo({ duration, bpm: options.tempoChangeValue, dots: 0 }, -30);
    } else if (options.tempoChangeText) {
      // Show tempo change text (rit., accel.)
      // VexFlow StaveModifierPosition: 0=LEFT, 1=RIGHT, 2=ABOVE, 3=BELOW, 4=BEGIN, 5=END
      stave.setStaveText(options.tempoChangeText, 2, {
        shiftY: -10,
      });
    }

    // Draw stave
    stave.setContext(context).draw();

    // Only render notes if measure has elements
    if (measure.elements.length > 0 && timeSignature) {
      try {
        // Convert measure to voice (with tuplet brackets)
        const { voice, tuplets } = measureToVoice(measure, timeSignature, clef, highlightedElementId);

        // Apply key signature accidentals if set
        if (keySignature) {
          const key = keySignatureToVexFlow(keySignature.fifths);
          Accidental.applyAccidentals([voice], key);
        }

        // Format and draw voice
        // Calculate available width (total width minus clef/signature space)
        const formatWidth = width - (showClef ? 40 : 0) - (showTimeSignature ? 30 : 0) - (showKeySignature ? 35 : 0) - 20;

        new Formatter()
          .joinVoices([voice])
          .format([voice], Math.max(formatWidth, 50));

        voice.draw(context, stave);

        // Draw tuplet brackets
        for (const tuplet of tuplets) {
          tuplet.setContext(context).draw();
        }
      } catch (error) {
        // Voice errors (tick count mismatch) are common during editing
        // Log but don't crash - incomplete measures are expected
        console.warn(`VexFlow voice error for measure ${measure.number}:`, error);
      }
    }

    lastStaveRef.current = stave;
    return stave;
  }, []);

  /**
   * Clear the VexFlow rendering context.
   */
  const clearContext = useCallback((
    context: RenderContext,
    width: number,
    height: number
  ) => {
    context.clear();
    context.setFillStyle('#fff');
    context.fillRect(0, 0, width, height);
  }, []);

  return {
    renderMeasure,
    clearContext,
  };
}
