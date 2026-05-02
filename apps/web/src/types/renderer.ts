/**
 * Renderer abstraction types for notation display.
 *
 * These interfaces decouple the rendering logic from specific libraries (e.g., VexFlow),
 * enabling alternative notation views (piano roll, guitar tab) in the future.
 */
import type { Composition, Pitch, MeasureElement, ClefType } from 'types';

// ============================================================================
// Core Renderer Types
// ============================================================================

/**
 * A rendered note that can be used for hit-testing and post-rendering effects.
 */
export interface RenderedNote {
  /** Unique identifier from the source element */
  id: string;
  /** The rendered visual object (library-specific, e.g., StaveNote for VexFlow) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  visual: any;
  /** Source element data for tie/pedal detection */
  element: MeasureElement;
  /** Cumulative beat position across all measures */
  globalBeat: number;
  /** Which row (system) this note is on */
  rowIndex: number;
  /** Bounding box for hit testing */
  bounds: BoundingBox;
}

/**
 * Simple bounding box for hit testing.
 */
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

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

// ============================================================================
// Layout Engine Types
// ============================================================================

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
 * Interface for layout calculation.
 * Decoupled from rendering to enable different layout strategies.
 */
export interface LayoutEngine {
  /**
   * Calculate layout for a composition.
   */
  calculateLayout(
    composition: Composition,
    availableWidth: number,
    config?: Partial<LayoutConfig>
  ): ScoreLayout;

  /**
   * Calculate width needed for a single measure.
   */
  calculateMeasureWidth(
    elements: MeasureElement[],
    isFirstInRow: boolean,
    availableWidth: number
  ): number;
}

// ============================================================================
// Click Detection Types
// ============================================================================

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

/**
 * Interface for hit testing.
 * Decoupled from rendering to enable consistent interaction across views.
 */
export interface ClickDetector {
  /**
   * Find what was clicked at the given position.
   */
  findTarget(
    x: number,
    y: number,
    renderedNotes: RenderedNote[],
    staves: StaveInfo[]
  ): ClickTarget;

  /**
   * Convert a position to a pitch (for adding new notes).
   */
  positionToPitch(y: number, staves: StaveInfo[]): Pitch | null;
}

// ============================================================================
// Renderer Interface
// ============================================================================

/**
 * Options for rendering a composition.
 */
export interface RenderOptions {
  /** Container width */
  width: number;
  /** Set of element IDs to highlight (e.g., during playback) */
  highlightedElementIds?: Set<string>;
  /** Currently selected element ID */
  selectedElementId?: string | null;
  /** Currently selected track ID */
  selectedTrackId?: string | null;
  /** Layout configuration overrides */
  layoutConfig?: Partial<LayoutConfig>;
}

/**
 * Result of rendering a composition.
 */
export interface RenderResult {
  /** Rendered notes for hit testing and post-processing */
  renderedNotes: RenderedNote[];
  /** Stave info for click detection */
  staves: StaveInfo[];
  /** Total height of rendered score */
  height: number;
  /** Count of notes rendered (excluding rests) */
  noteCount: number;
}

/**
 * Interface for notation rendering.
 * Implementations can use VexFlow, canvas, SVG, or other technologies.
 */
export interface NotationRenderer {
  /**
   * Initialize the renderer with a container element.
   */
  initialize(container: HTMLElement): void;

  /**
   * Render a composition to the container.
   */
  render(composition: Composition, options: RenderOptions): RenderResult;

  /**
   * Clean up and dispose of renderer resources.
   */
  dispose(): void;

  /**
   * Get the rendered SVG element (for export).
   */
  getSvgElement(): SVGElement | null;
}

// ============================================================================
// Factory Type
// ============================================================================

/**
 * Factory for creating renderer instances.
 * Enables dependency injection and testing.
 */
export interface RendererFactory {
  /**
   * Create a notation renderer.
   */
  createRenderer(type: 'vexflow' | 'canvas' | 'custom'): NotationRenderer;

  /**
   * Create a layout engine.
   */
  createLayoutEngine(): LayoutEngine;

  /**
   * Create a click detector.
   */
  createClickDetector(): ClickDetector;
}
