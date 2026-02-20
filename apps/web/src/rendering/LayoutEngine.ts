/**
 * Layout engine for score rendering.
 *
 * Extracted from ScoreView.tsx for testability and reuse.
 * Implements the LayoutEngine interface from types/renderer.ts.
 */
import type { Composition, MeasureElement, Track, ClefType } from 'types';
import type { LayoutEngine, LayoutConfig, ScoreLayout, RowLayout } from '../types/renderer';
import { getInstrument, parsePitchRange } from 'music-engine';
import type { MidiPitchRange } from 'music-engine';
import { LAYOUT, calculateMeasureWidth as calculateWidth } from './vexflowHelpers';

/**
 * Default layout configuration matching existing ScoreView behavior.
 */
export const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
  margin: LAYOUT.MARGIN,
  clefWidth: LAYOUT.CLEF_WIDTH,
  staveHeight: LAYOUT.STAVE_HEIGHT,
  grandStaffSpacing: LAYOUT.GRAND_STAFF_SPACING,
  trackGap: LAYOUT.TRACK_GAP,
  ledgerLineRange: LAYOUT.LEDGER_LINE_RANGE,
  minMeasureWidth: LAYOUT.MIN_MEASURE_WIDTH,
  maxMeasuresPerRow: LAYOUT.MEASURES_PER_ROW,
};

/**
 * Information about a track's staves (for calculating system height).
 */
export interface TrackStaveInfo {
  name: string;
  clefs: ClefType[];
  /** Per-stave MIDI pitch ranges (same index as clefs). Undefined entries = no clamping. */
  pitchRanges: (MidiPitchRange | undefined)[];
}

/**
 * Get stave information for each track.
 */
export function getTrackStaveInfo(tracks: Track[]): TrackStaveInfo[] {
  return tracks.map(track => {
    // Get instrument to determine clefs
    const instrument = track.instrumentId ? getInstrument(track.instrumentId) : undefined;

    // Determine clefs from: staves > instrument defaults > fallback treble
    let clefs: ClefType[];
    if (track.staves && track.staves.length > 0) {
      clefs = track.staves.map(s => s.clef);
    } else if (instrument?.defaultClefs && instrument.defaultClefs.length > 0) {
      clefs = instrument.defaultClefs;
    } else {
      clefs = ['treble'];
    }

    // Build per-stave pitch ranges from instrument definition
    // staveRanges splits writtenRange per-stave (grand staff); writtenRange is the full range
    const pitchRanges: (MidiPitchRange | undefined)[] = clefs.map((_, i) => {
      const rangeStr = instrument?.staveRanges?.[i] ?? instrument?.writtenRange;
      return rangeStr ? parsePitchRange(rangeStr) ?? undefined : undefined;
    });

    return {
      name: track.name,
      clefs,
      pitchRanges,
    };
  });
}

/**
 * Get measures from a track, supporting both legacy parts and new staves structure.
 * For multi-stave tracks, returns the stave with the most measures so the layout
 * accounts for notes on any stave (e.g., bass clef may have more measures than treble).
 */
export function getTrackMeasures(track: Track): { elements: MeasureElement[] }[] {
  // Try new staves structure first
  if (track.staves && track.staves.length > 0) {
    let longest: { elements: MeasureElement[] }[] = [];
    for (const stave of track.staves) {
      const measures = stave.voices?.[0]?.measures ?? [];
      if (measures.length > longest.length) {
        longest = measures;
      }
    }
    return longest;
  }
  // Fall back to legacy parts structure
  if (track.parts && track.parts.length > 0) {
    return track.parts[0]?.voices?.[0]?.measures ?? [];
  }
  return [];
}

/**
 * Get the track with the maximum measure count for row grouping.
 * During multi-track editing, different tracks may have different measure counts.
 */
export function getMaxMeasuresAcrossTracks(tracks: Track[]): { elements: MeasureElement[] }[] {
  let maxMeasures: { elements: MeasureElement[] }[] = [];

  for (const track of tracks) {
    const trackMeasures = getTrackMeasures(track);
    if (trackMeasures.length > maxMeasures.length) {
      maxMeasures = trackMeasures;
    }
  }

  return maxMeasures;
}

/**
 * Justify a row by stretching measure widths to fill available width.
 */
function justifyRow(
  measureIndices: number[],
  measureWidths: number[],
  availableWidth: number
): RowLayout {
  const contentWidth = measureWidths.reduce((a, b) => a + b, 0);
  const stretchFactor = availableWidth / contentWidth;

  // Apply stretch factor to each measure width
  const stretchedWidths = measureWidths.map(w => Math.floor(w * stretchFactor));

  // Distribute any remaining pixels to avoid rounding gaps
  const totalStretched = stretchedWidths.reduce((a, b) => a + b, 0);
  let remainder = availableWidth - totalStretched;
  for (let i = 0; i < stretchedWidths.length && remainder > 0; i++) {
    stretchedWidths[i]++;
    remainder--;
  }

  return { measureIndices, measureWidths: stretchedWidths };
}

/**
 * Group measures into rows based on available width.
 */
export function groupMeasuresIntoRows(
  measures: { elements: MeasureElement[] }[],
  availableWidth: number,
  config: LayoutConfig = DEFAULT_LAYOUT_CONFIG
): RowLayout[] {
  const rows: RowLayout[] = [];
  let currentRow: number[] = [];
  let currentRowWidths: number[] = [];
  let currentRowWidth = config.margin;

  const numMeasures = Math.max(1, measures.length);
  const usableWidth = availableWidth - config.margin * 2;

  // Group measures into rows based on width
  for (let i = 0; i < numMeasures; i++) {
    const isFirstInRow = currentRow.length === 0;
    const elements = measures[i]?.elements ?? [];
    const measureWidth = calculateWidth(elements, isFirstInRow, availableWidth);

    if (currentRowWidth + measureWidth > availableWidth - config.margin && currentRow.length > 0) {
      // Finalize current row with justified widths
      rows.push(justifyRow(currentRow, currentRowWidths, usableWidth));
      currentRow = [i];
      const firstWidth = calculateWidth(elements, true, availableWidth);
      currentRowWidths = [firstWidth];
      currentRowWidth = config.margin + firstWidth;
    } else {
      currentRow.push(i);
      currentRowWidths.push(measureWidth);
      currentRowWidth += measureWidth;
    }
  }

  if (currentRow.length > 0) {
    // Don't justify the last row if it's less than 60% full
    const contentWidth = currentRowWidths.reduce((a, b) => a + b, 0);
    if (contentWidth / usableWidth >= 0.6) {
      rows.push(justifyRow(currentRow, currentRowWidths, usableWidth));
    } else {
      rows.push({ measureIndices: currentRow, measureWidths: currentRowWidths });
    }
  }

  return rows;
}

/**
 * Calculate total system height (height of one row with all tracks).
 */
export function calculateSystemHeight(
  trackStaveInfo: TrackStaveInfo[],
  config: LayoutConfig = DEFAULT_LAYOUT_CONFIG
): number {
  return trackStaveInfo.reduce((sum, trackInfo, idx) => {
    const firstStaveHeight = config.staveHeight;
    const additionalStavesHeight = (trackInfo.clefs.length - 1) * config.grandStaffSpacing;
    const trackGap = idx < trackStaveInfo.length - 1 ? config.trackGap : 0;
    return sum + firstStaveHeight + additionalStavesHeight + trackGap;
  }, 0);
}

/**
 * Default layout engine implementation.
 */
export class DefaultLayoutEngine implements LayoutEngine {
  calculateLayout(
    composition: Composition,
    availableWidth: number,
    config?: Partial<LayoutConfig>
  ): ScoreLayout {
    const fullConfig = { ...DEFAULT_LAYOUT_CONFIG, ...config };

    // Get stave information for all tracks
    const trackStaveInfo = getTrackStaveInfo(composition.tracks);

    // Get maximum measure count across all tracks
    const measures = getMaxMeasuresAcrossTracks(composition.tracks);

    // Group measures into rows
    const rows = groupMeasuresIntoRows(measures, availableWidth, fullConfig);

    // Calculate system height
    const systemHeight = calculateSystemHeight(trackStaveInfo, fullConfig);

    // Total height = rows * system height + padding
    const totalHeight = rows.length * systemHeight + 80;

    return {
      rows,
      totalHeight,
      width: availableWidth,
      systemHeight,
    };
  }

  calculateMeasureWidth(
    elements: MeasureElement[],
    isFirstInRow: boolean,
    availableWidth: number
  ): number {
    return calculateWidth(elements, isFirstInRow, availableWidth);
  }
}

/**
 * Create a layout engine instance.
 */
export function createLayoutEngine(): LayoutEngine {
  return new DefaultLayoutEngine();
}
