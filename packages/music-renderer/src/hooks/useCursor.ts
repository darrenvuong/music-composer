import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { Duration, TimeSignature } from 'types';
import Fraction from 'fraction.js';

/**
 * Cursor position state.
 */
export interface CursorState {
  /** Index of current measure (0-based) */
  measureIndex: number;
  /** Beat position within measure as fraction */
  beatPosition: Duration;
  /** Whether cursor is visible */
  isVisible: boolean;
}

/**
 * Actions to manipulate cursor.
 */
export interface CursorActions {
  /** Advance cursor by given duration */
  advanceCursor: (duration: Duration) => void;
  /** Set cursor to specific position */
  setCursorPosition: (measureIndex: number, beatPosition: Duration) => void;
  /** Jump to start of a measure */
  jumpToMeasure: (measureIndex: number) => void;
  /** Move to next measure */
  nextMeasure: () => void;
  /** Move to previous measure */
  previousMeasure: () => void;
  /** Show/hide cursor */
  setVisible: (visible: boolean) => void;
  /** Reset cursor to start */
  reset: () => void;
}

interface UseCursorOptions {
  /** Time signature for measure duration calculation */
  timeSignature: TimeSignature;
  /** Total number of measures */
  measureCount: number;
  /** Whether to auto-create new measure when cursor exceeds last measure */
  autoCreateMeasure?: boolean;
  /** Callback when cursor needs new measure created */
  onNeedNewMeasure?: () => void;
}

/**
 * Hook for managing cursor state in notation editor.
 *
 * The cursor tracks the insertion point for new notes:
 * - measureIndex: which measure the cursor is in
 * - beatPosition: beat offset within the measure (as Duration fraction)
 *
 * Auto-advances after note placement to next beat position.
 * Wraps to next measure when exceeding measure duration.
 */
export function useCursor(options: UseCursorOptions): [CursorState, CursorActions] {
  const { timeSignature, measureCount, autoCreateMeasure = true, onNeedNewMeasure } = options;

  // Initial cursor state: start of first measure
  const [cursor, setCursor] = useState<CursorState>({
    measureIndex: 0,
    beatPosition: { numerator: 0, denominator: 1 },
    isVisible: true,
  });

  // Track if we need a new measure (to call callback outside setState)
  const [needsNewMeasure, setNeedsNewMeasure] = useState(false);

  // Store callback in ref to avoid dependency issues
  const onNeedNewMeasureRef = useRef(onNeedNewMeasure);
  onNeedNewMeasureRef.current = onNeedNewMeasure;

  // Call onNeedNewMeasure outside of setState via useEffect
  useEffect(() => {
    if (needsNewMeasure && autoCreateMeasure && onNeedNewMeasureRef.current) {
      onNeedNewMeasureRef.current();
      setNeedsNewMeasure(false);
    }
  }, [needsNewMeasure, autoCreateMeasure]);

  // Measure duration as Fraction
  const measureDuration = useMemo(
    () => new Fraction(timeSignature.numerator, timeSignature.denominator),
    [timeSignature.numerator, timeSignature.denominator]
  );

  /**
   * Advance cursor by given duration.
   * Wraps to next measure if exceeding current measure.
   */
  const advanceCursor = useCallback((duration: Duration) => {
    setCursor((prev) => {
      const currentBeat = new Fraction(prev.beatPosition.numerator, prev.beatPosition.denominator);
      const noteDuration = new Fraction(duration.numerator, duration.denominator);
      const newBeat = currentBeat.add(noteDuration);

      // Check if we've exceeded measure duration
      if (newBeat.compare(measureDuration) >= 0) {
        // Calculate overflow into next measure
        const overflow = newBeat.sub(measureDuration);
        const newMeasureIndex = prev.measureIndex + 1;

        // Check if we need a new measure - signal via state, not direct call
        if (newMeasureIndex >= measureCount && autoCreateMeasure) {
          // Signal that we need a new measure (will be handled by useEffect)
          setTimeout(() => setNeedsNewMeasure(true), 0);
          // Advance cursor anyway - the note handler will create the measure
        }

        // Always advance to new measure (even if it doesn't exist yet)
        // handleNotePlacement in NotationEditor handles creating missing measures
        return {
          ...prev,
          measureIndex: newMeasureIndex,
          beatPosition: {
            numerator: Number(overflow.n),
            denominator: Number(overflow.d),
          },
        };
      }

      // Stay in current measure
      return {
        ...prev,
        beatPosition: {
          numerator: Number(newBeat.n),
          denominator: Number(newBeat.d),
        },
      };
    });
  }, [measureDuration, measureCount, autoCreateMeasure]);

  /**
   * Set cursor to specific position.
   */
  const setCursorPosition = useCallback((measureIndex: number, beatPosition: Duration) => {
    setCursor((prev) => ({
      ...prev,
      measureIndex: Math.max(0, Math.min(measureIndex, measureCount - 1)),
      beatPosition,
    }));
  }, [measureCount]);

  /**
   * Jump to start of a measure.
   */
  const jumpToMeasure = useCallback((measureIndex: number) => {
    setCursor((prev) => ({
      ...prev,
      measureIndex: Math.max(0, Math.min(measureIndex, measureCount - 1)),
      beatPosition: { numerator: 0, denominator: 1 },
    }));
  }, [measureCount]);

  /**
   * Move to next measure.
   */
  const nextMeasure = useCallback(() => {
    setCursor((prev) => {
      const newIndex = prev.measureIndex + 1;
      if (newIndex >= measureCount) {
        // Signal that we need a new measure (will be handled by useEffect)
        setTimeout(() => setNeedsNewMeasure(true), 0);
        return prev;
      }
      return {
        ...prev,
        measureIndex: newIndex,
        beatPosition: { numerator: 0, denominator: 1 },
      };
    });
  }, [measureCount]);

  /**
   * Move to previous measure.
   */
  const previousMeasure = useCallback(() => {
    setCursor((prev) => ({
      ...prev,
      measureIndex: Math.max(0, prev.measureIndex - 1),
      beatPosition: { numerator: 0, denominator: 1 },
    }));
  }, []);

  /**
   * Show/hide cursor.
   */
  const setVisible = useCallback((visible: boolean) => {
    setCursor((prev) => ({ ...prev, isVisible: visible }));
  }, []);

  /**
   * Reset cursor to start.
   */
  const reset = useCallback(() => {
    setCursor({
      measureIndex: 0,
      beatPosition: { numerator: 0, denominator: 1 },
      isVisible: true,
    });
  }, []);

  const actions: CursorActions = useMemo(() => ({
    advanceCursor,
    setCursorPosition,
    jumpToMeasure,
    nextMeasure,
    previousMeasure,
    setVisible,
    reset,
  }), [advanceCursor, setCursorPosition, jumpToMeasure, nextMeasure, previousMeasure, setVisible, reset]);

  return [cursor, actions];
}

/**
 * Calculate X position of cursor within a measure.
 * Returns fraction of measure width (0 to 1).
 */
export function getCursorXFraction(beatPosition: Duration, timeSignature: TimeSignature): number {
  const beat = new Fraction(beatPosition.numerator, beatPosition.denominator);
  const measureDuration = new Fraction(timeSignature.numerator, timeSignature.denominator);

  if (measureDuration.valueOf() === 0) return 0;

  return beat.div(measureDuration).valueOf();
}
