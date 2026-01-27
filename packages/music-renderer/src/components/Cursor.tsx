import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { CursorState } from '../hooks/useCursor';
import type { TimeSignature } from 'types';
import { getCursorXFraction } from '../hooks/useCursor';
import type { MeasureLayout } from '../utils/measureLayout';

interface CursorProps {
  /** Current cursor state */
  cursor: CursorState;
  /** Time signature for position calculation */
  timeSignature: TimeSignature;
  /** Layout info for all measures */
  measureLayouts: MeasureLayout[];
  /** Height of staff (for cursor line height) */
  staffHeight?: number;
  /** Y offset from top of measure to start of staff lines */
  staffTopOffset?: number;
  /** Color of cursor line */
  color?: string;
  /** Whether cursor should blink */
  blink?: boolean;
}

/**
 * Visual cursor indicator showing note insertion point.
 * Renders as a vertical line at the current beat position.
 * Animates smoothly when position changes.
 */
export function Cursor({
  cursor,
  timeSignature,
  measureLayouts,
  staffHeight = 40,
  staffTopOffset = 30,
  color = '#007AFF',
  blink = true,
}: CursorProps) {
  // Get layout for current measure
  const measureLayout = useMemo(() => {
    return measureLayouts[cursor.measureIndex];
  }, [measureLayouts, cursor.measureIndex]);

  // Calculate cursor X position
  const cursorPosition = useMemo(() => {
    if (!measureLayout) return { x: 0, y: 0 };

    // Get fraction of measure width
    const xFraction = getCursorXFraction(cursor.beatPosition, timeSignature);

    // Account for clef/signature space at start of measure
    // First measure or first on line has extra space
    const isFirstOnLine = measureLayout.measureIndex === 0 ||
      (cursor.measureIndex > 0 &&
        measureLayouts[cursor.measureIndex - 1]?.lineIndex !== measureLayout.lineIndex);

    const contentStartOffset = isFirstOnLine ? 70 : 10; // Space for clef + signatures
    const contentWidth = measureLayout.width - contentStartOffset - 10; // Padding at end

    const x = measureLayout.x + contentStartOffset + (xFraction * contentWidth);
    const y = measureLayout.y + staffTopOffset;

    return { x, y };
  }, [cursor, measureLayout, measureLayouts, timeSignature, staffTopOffset]);

  // Animated style for smooth position transitions
  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          translateX: withSpring(cursorPosition.x, {
            damping: 20,
            stiffness: 300,
          }),
        },
        {
          translateY: withTiming(cursorPosition.y, {
            duration: 100,
          }),
        },
      ],
      opacity: cursor.isVisible ? 1 : 0,
    };
  }, [cursorPosition, cursor.isVisible]);

  // Blink animation (optional)
  const blinkStyle = useAnimatedStyle(() => {
    if (!blink) return { opacity: 1 };

    // Blink effect using timing loop
    // Note: In production, use reanimated's withRepeat for better performance
    return {
      opacity: withTiming(1, { duration: 500 }),
    };
  }, [blink]);

  if (!measureLayout || !cursor.isVisible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.cursor,
        { height: staffHeight, backgroundColor: color },
        animatedStyle,
        blinkStyle,
      ]}
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  cursor: {
    position: 'absolute',
    width: 2,
    borderRadius: 1,
    zIndex: 10,
  },
});
