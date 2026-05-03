/**
 * Renderer abstraction types for notation display.
 */
import type { Pitch, ClefType } from 'types';

/**
 * Information about a rendered stave for click detection.
 */
export interface StaveInfo {
  /** Y coordinate of top staff line */
  topLineY: number;
  /** Y coordinate of bottom staff line */
  bottomLineY: number;
  /** Spacing between staff lines */
  lineSpacing: number;
  /** Clef type for pitch conversion */
  clef: ClefType;
  /** Track this stave belongs to */
  trackId: string;
  /** Track index */
  trackIndex: number;
  /** Stave index within track (for multi-stave instruments) */
  staveIndex: number;
  /** Optional pitch range (MIDI) for clamping click input */
  pitchRange?: { low: number; high: number };
  /** Measure index this stave segment represents */
  measureIndex?: number;
  /** X coordinate of the left edge of this measure */
  startX?: number;
  /** X coordinate of the right edge of this measure */
  endX?: number;
}

/**
 * A row of measures (one system of the score).
 */
export interface RowLayout {
  /** Indices of measures in this row */
  measureIndices: number[];
  /** Calculated widths for each measure (possibly justified) */
  measureWidths: number[];
}

/**
 * Layout configuration constants.
 */
export interface LayoutConfig {
  /** Left/right margin */
  margin: number;
  /** Width reserved for clef, time signature, key signature */
  clefWidth: number;
  /** Height of a single stave */
  staveHeight: number;
  /** Spacing between staves of same track (grand staff) */
  grandStaffSpacing: number;
  /** Gap between different tracks */
  trackGap: number;
  /** Number of ledger lines above/below staff for click detection */
  ledgerLineRange: number;
  /** Minimum measure width */
  minMeasureWidth: number;
  /** Maximum measures per row (for fixed layout) */
  maxMeasuresPerRow?: number;
}

/**
 * Output from layout engine.
 */
export interface ScoreLayout {
  /** Rows of measures */
  rows: RowLayout[];
  /** Total height of the score */
  totalHeight: number;
  /** Width used for rendering */
  width: number;
  /** Height of each system (row of staves) */
  systemHeight: number;
}

/**
 * Result of a click/tap on the notation.
 */
export interface ClickTarget {
  /** Type of target clicked */
  type: 'note' | 'rest' | 'chord' | 'staff' | 'none';
  /** Element ID if a note/chord/rest was clicked */
  elementId?: string;
  /** Pitch if staff was clicked (for adding new notes) */
  pitch?: Pitch;
  /** Track that was clicked */
  trackId?: string;
  /** Stave index within track */
  staveIndex?: number;
}
