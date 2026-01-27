import { useCallback, useMemo } from 'react';
import { Gesture, type ExclusiveGesture } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { Stave } from 'vexflow';
import type { Pitch, Duration } from 'types';
import { touchYToPitch } from '../utils/pitchMapping';
import type { MeasureLayout } from '../utils/measureLayout';

export interface NotePlacementEvent {
  /** Pitch determined from tap position */
  pitch: Pitch;
  /** Measure index where note should be placed */
  measureIndex: number;
  /** Beat position within measure (from cursor) */
  beatPosition: Duration;
  /** Whether this is a rest (no pitch, just duration) */
  isRest: boolean;
}

export interface UseTouchToNoteOptions {
  /** Layout info for all measures */
  measureLayouts: MeasureLayout[];
  /** Map of measureIndex -> VexFlow Stave for Y-to-pitch conversion */
  staveRefs: React.MutableRefObject<Map<number, Stave>>;
  /** Current cursor measure index */
  cursorMeasureIndex: number;
  /** Current cursor beat position */
  cursorBeatPosition: Duration;
  /** Clef for pitch mapping */
  clef: 'treble' | 'bass';
  /** Whether in rest mode (tap places rest instead of note) */
  isRestMode: boolean;
  /** Callback when note should be placed */
  onNotePlacement: (event: NotePlacementEvent) => void;
  /** Callback for pitch preview during drag */
  onPitchPreview?: (snapY: number | null) => void;
  /** Whether input is disabled */
  disabled?: boolean;
}

export interface UseTouchToNoteResult {
  /** Gesture to attach to staff view */
  gesture: ExclusiveGesture;
  /** Current preview Y position (for visual feedback during drag) */
  previewY: SharedValue<number | null>;
}

/**
 * Hook for handling touch-to-note gestures on staff.
 *
 * Handles:
 * - Tap: Place note at tapped pitch, current cursor beat position
 * - Pan: Preview pitch while dragging, place on release
 *
 * Uses worklets for smooth gesture handling on UI thread.
 *
 * IMPORTANT: Requires staveRefs Map containing ALL rendered staves,
 * not just the cursor measure. This allows tapping on any measure
 * to get accurate pitch conversion.
 */
export function useTouchToNote(options: UseTouchToNoteOptions): UseTouchToNoteResult {
  const {
    measureLayouts,
    staveRefs,
    cursorMeasureIndex,
    cursorBeatPosition,
    clef,
    isRestMode,
    onNotePlacement,
    onPitchPreview,
    disabled = false,
  } = options;

  // Shared value for preview position
  const previewY = useSharedValue<number | null>(null);

  // Get current measure layout
  const currentMeasureLayout = useMemo(() => {
    return measureLayouts[cursorMeasureIndex];
  }, [measureLayouts, cursorMeasureIndex]);

  // Cache stave Y offset for coordinate calculation
  const staveYOffset = useMemo(() => {
    return currentMeasureLayout?.y ?? 0;
  }, [currentMeasureLayout]);

  /**
   * Find which measure was tapped based on touch coordinates.
   */
  const findTappedMeasure = useCallback((touchX: number, touchY: number): number => {
    for (const layout of measureLayouts) {
      if (touchX >= layout.x && touchX <= layout.x + layout.width &&
          touchY >= layout.y && touchY <= layout.y + 100) { // Approximate staff height
        return layout.measureIndex;
      }
    }
    return cursorMeasureIndex; // Default to cursor measure if no match
  }, [measureLayouts, cursorMeasureIndex]);

  /**
   * Convert touch Y to pitch using VexFlow stave.
   * Called from gesture callbacks via runOnJS.
   * Uses stave from staveRefs Map for the tapped measure.
   */
  const calculatePitch = useCallback((touchY: number, measureIndex: number): Pitch | null => {
    const stave = staveRefs.current.get(measureIndex);
    const measureLayout = measureLayouts[measureIndex];
    const measureStaveY = measureLayout?.y ?? 0;

    if (!stave) {
      // Fallback: estimate pitch without stave reference
      return estimatePitchFromY(touchY, measureStaveY, clef);
    }

    const result = touchYToPitch(touchY, stave, measureStaveY, clef);
    return result.pitch;
  }, [staveRefs, measureLayouts, clef]);

  /**
   * Handle note placement from tap or pan end.
   */
  const handlePlacement = useCallback((touchX: number, touchY: number) => {
    console.log('handlePlacement called:', { touchX, touchY, disabled });
    if (disabled) return;

    // Find which measure was tapped
    const tappedMeasure = findTappedMeasure(touchX, touchY);
    console.log('Tapped measure:', tappedMeasure, 'staveRefs count:', staveRefs.current.size);

    if (isRestMode) {
      // Rest mode: place rest at cursor position (pitch doesn't matter)
      onNotePlacement({
        pitch: { step: 'C', octave: 4 }, // Dummy pitch for rest
        measureIndex: cursorMeasureIndex,
        beatPosition: cursorBeatPosition,
        isRest: true,
      });
    } else {
      // Note mode: convert Y to pitch using tapped measure's stave
      const pitch = calculatePitch(touchY, tappedMeasure);
      if (pitch) {
        onNotePlacement({
          pitch,
          measureIndex: cursorMeasureIndex, // Note goes at cursor, not tap location
          beatPosition: cursorBeatPosition,
          isRest: false,
        });
      }
    }
  }, [disabled, findTappedMeasure, isRestMode, calculatePitch, cursorMeasureIndex, cursorBeatPosition, onNotePlacement]);

  /**
   * Handle pitch preview during drag.
   */
  const handlePreview = useCallback((touchY: number | null) => {
    if (onPitchPreview) {
      if (touchY === null) {
        onPitchPreview(null);
      } else {
        // Calculate snapped Y for preview
        const stave = staveRefs.current.get(cursorMeasureIndex);
        if (stave) {
          const result = touchYToPitch(touchY, stave, staveYOffset, clef);
          onPitchPreview(result.snapY);
        } else {
          onPitchPreview(touchY);
        }
      }
    }
  }, [staveRefs, cursorMeasureIndex, staveYOffset, clef, onPitchPreview]);

  // Tap gesture for immediate note placement
  const tapGesture = useMemo(() => {
    return Gesture.Tap()
      .enabled(!disabled)
      .onEnd((event) => {
        'worklet';
        runOnJS(handlePlacement)(event.x, event.y);
      });
  }, [disabled, handlePlacement]);

  // Pan gesture for drag-to-pitch adjustment
  const panGesture = useMemo(() => {
    return Gesture.Pan()
      .enabled(!disabled)
      .onUpdate((event) => {
        'worklet';
        previewY.value = event.y;
        runOnJS(handlePreview)(event.y);
      })
      .onEnd((event) => {
        'worklet';
        previewY.value = null;
        runOnJS(handlePlacement)(event.x, event.y);
        runOnJS(handlePreview)(null);
      });
  }, [disabled, handlePlacement, handlePreview, previewY]);

  // Compose gestures - tap takes priority over pan
  const gesture = useMemo(() => {
    return Gesture.Exclusive(tapGesture, panGesture);
  }, [tapGesture, panGesture]);

  return {
    gesture,
    previewY,
  };
}

/**
 * Fallback pitch estimation when stave reference not available.
 * Uses approximate staff line spacing.
 */
export function estimatePitchFromY(
  touchY: number,
  staveY: number,
  clef: 'treble' | 'bass'
): Pitch {
  // Approximate staff spacing: 10px per line, 5 lines
  const lineSpacing = 10;
  const staffTop = staveY + 30; // Approximate top of staff

  const relativeY = touchY - staffTop;
  const lineNumber = Math.round(relativeY / (lineSpacing / 2)) / 2;

  // Map line to pitch (simplified)
  const STEPS: Array<Pitch['step']> = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

  if (clef === 'treble') {
    // Treble: line 0 = F5, line 4 = E4
    const baseStep = 3; // F
    const baseOctave = 5;
    const offset = Math.round(lineNumber * 2);

    let stepIndex = baseStep - offset;
    let octave = baseOctave;

    while (stepIndex < 0) {
      stepIndex += 7;
      octave--;
    }
    while (stepIndex >= 7) {
      stepIndex -= 7;
      octave++;
    }

    return { step: STEPS[stepIndex], octave };
  } else {
    // Bass: line 0 = A3, line 4 = G2
    const baseStep = 5; // A
    const baseOctave = 3;
    const offset = Math.round(lineNumber * 2);

    let stepIndex = baseStep - offset;
    let octave = baseOctave;

    while (stepIndex < 0) {
      stepIndex += 7;
      octave--;
    }
    while (stepIndex >= 7) {
      stepIndex -= 7;
      octave++;
    }

    return { step: STEPS[stepIndex], octave };
  }
}
