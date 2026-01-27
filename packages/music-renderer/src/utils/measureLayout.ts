import type { Measure } from 'types';

/**
 * Layout information for a single measure.
 */
export interface MeasureLayout {
  measureIndex: number;
  x: number;
  y: number;
  width: number;
  lineIndex: number;
}

/**
 * Configuration for staff layout calculation.
 */
export interface StaffLayoutConfig {
  /** Total viewport width */
  viewportWidth: number;
  /** Left margin before first measure */
  leftMargin: number;
  /** Right margin after last measure */
  rightMargin: number;
  /** Vertical spacing between staff lines */
  lineSpacing: number;
  /** Minimum width for a measure */
  minMeasureWidth: number;
  /** Maximum width for a measure */
  maxMeasureWidth: number;
  /** Whether first measure of each line shows clef */
  showClefOnLineStart: boolean;
  /** Extra width for clef display */
  clefWidth: number;
  /** Extra width for time signature display */
  timeSignatureWidth: number;
  /** Extra width for key signature display */
  keySignatureWidth: number;
}

/**
 * Default layout configuration.
 */
export const DEFAULT_LAYOUT_CONFIG: StaffLayoutConfig = {
  viewportWidth: 400,
  leftMargin: 10,
  rightMargin: 10,
  lineSpacing: 120, // Space for staff + some padding
  minMeasureWidth: 100,
  maxMeasureWidth: 300,
  showClefOnLineStart: true,
  clefWidth: 40,
  timeSignatureWidth: 30,
  keySignatureWidth: 35,
};

/**
 * Calculate width for a single measure based on content.
 * More notes = wider measure (up to max).
 */
export function calculateMeasureWidth(
  measure: Measure,
  config: StaffLayoutConfig = DEFAULT_LAYOUT_CONFIG,
  isFirstOnLine = false,
  showTimeSignature = false,
  showKeySignature = false
): number {
  // Base width per element (note/rest)
  const perElement = 35;
  const contentWidth = Math.max(measure.elements.length * perElement, config.minMeasureWidth);

  let width = Math.min(contentWidth, config.maxMeasureWidth);

  // Add space for clef on first measure of line
  if (isFirstOnLine && config.showClefOnLineStart) {
    width += config.clefWidth;
  }

  // Add space for time signature if shown
  if (showTimeSignature) {
    width += config.timeSignatureWidth;
  }

  // Add space for key signature if shown
  if (showKeySignature) {
    width += config.keySignatureWidth;
  }

  return width;
}

/**
 * Calculate layout for all measures with automatic line wrapping.
 * Returns position and size for each measure.
 */
export function calculateStaffLayout(
  measures: Measure[],
  config: Partial<StaffLayoutConfig> = {},
  showTimeSignatureOnFirst = true,
  showKeySignatureOnFirst = true
): MeasureLayout[] {
  const cfg = { ...DEFAULT_LAYOUT_CONFIG, ...config };
  const availableWidth = cfg.viewportWidth - cfg.leftMargin - cfg.rightMargin;

  const layouts: MeasureLayout[] = [];
  let currentX = cfg.leftMargin;
  let currentLine = 0;
  let currentY = 0;
  let isFirstOnLine = true;

  for (let i = 0; i < measures.length; i++) {
    const measure = measures[i];

    // Calculate measure width
    const showTimeSig = showTimeSignatureOnFirst && i === 0;
    const showKeySig = showKeySignatureOnFirst && i === 0;
    const measureWidth = calculateMeasureWidth(measure, cfg, isFirstOnLine, showTimeSig, showKeySig);

    // Check if measure fits on current line
    if (!isFirstOnLine && currentX + measureWidth > cfg.viewportWidth - cfg.rightMargin) {
      // Wrap to new line
      currentLine++;
      currentX = cfg.leftMargin;
      currentY = currentLine * cfg.lineSpacing;
      isFirstOnLine = true;

      // Recalculate width for first measure on new line
      const newWidth = calculateMeasureWidth(measure, cfg, true, false, false);

      layouts.push({
        measureIndex: i,
        x: currentX,
        y: currentY,
        width: newWidth,
        lineIndex: currentLine,
      });

      currentX += newWidth;
    } else {
      layouts.push({
        measureIndex: i,
        x: currentX,
        y: currentY,
        width: measureWidth,
        lineIndex: currentLine,
      });

      currentX += measureWidth;
    }

    isFirstOnLine = false;
  }

  return layouts;
}

/**
 * Get measures that should be visible in a viewport.
 * Useful for virtualization of large compositions.
 */
export function getVisibleMeasures(
  layouts: MeasureLayout[],
  scrollY: number,
  viewportHeight: number,
  buffer = 1 // Extra lines to render above/below
): MeasureLayout[] {
  const minLine = Math.max(0, Math.floor(scrollY / DEFAULT_LAYOUT_CONFIG.lineSpacing) - buffer);
  const maxLine = Math.ceil((scrollY + viewportHeight) / DEFAULT_LAYOUT_CONFIG.lineSpacing) + buffer;

  return layouts.filter(l => l.lineIndex >= minLine && l.lineIndex <= maxLine);
}
