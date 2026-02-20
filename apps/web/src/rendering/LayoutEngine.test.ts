/**
 * Tests for LayoutEngine.
 */
import { describe, it, expect } from 'vitest';
import {
  getTrackStaveInfo,
  getTrackMeasures,
  getMaxMeasuresAcrossTracks,
  groupMeasuresIntoRows,
  calculateSystemHeight,
  DEFAULT_LAYOUT_CONFIG,
  DefaultLayoutEngine,
  createLayoutEngine,
} from './LayoutEngine';
import type { Track, MeasureElement } from 'types';

// Helper to create a minimal track
function createTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: 'track-1',
    name: 'Test Track',
    instrumentId: 'piano',
    volume: 1,
    parts: [{
      id: 'part-1',
      voices: [{
        id: 'voice-1',
        measures: [],
      }],
    }],
    ...overrides,
  } as Track;
}

// Helper to create a measure with elements
function createMeasure(elementCount: number, measureIndex = 0): { id: string; number: number; elements: MeasureElement[] } {
  const elements: MeasureElement[] = [];
  for (let i = 0; i < elementCount; i++) {
    elements.push({
      id: `note-${measureIndex}-${i}`,
      type: 'note',
      pitch: { step: 'C', octave: 4 },
      duration: { numerator: 1, denominator: 4 },
    } as MeasureElement);
  }
  return { id: `measure-${measureIndex}`, number: measureIndex + 1, elements };
}

describe('getTrackStaveInfo', () => {
  it('returns treble clef for track without staves or instrument', () => {
    const track = createTrack({ instrumentId: undefined });
    const result = getTrackStaveInfo([track]);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Test Track');
    expect(result[0].clefs).toEqual(['treble']);
  });

  it('uses clefs from staves when available', () => {
    const track = createTrack({
      staves: [
        { id: 's1', clef: 'treble', voices: [] },
        { id: 's2', clef: 'bass', voices: [] },
      ],
    });
    const result = getTrackStaveInfo([track]);

    expect(result[0].clefs).toEqual(['treble', 'bass']);
  });

  it('handles multiple tracks', () => {
    const tracks = [
      createTrack({ name: 'Piano', staves: [{ id: 's1', clef: 'treble', voices: [] }] }),
      createTrack({ id: 'track-2', name: 'Bass', staves: [{ id: 's2', clef: 'bass', voices: [] }] }),
    ];
    const result = getTrackStaveInfo(tracks);

    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Piano');
    expect(result[1].name).toBe('Bass');
  });

  it('includes pitch ranges for piano (instrument with staveRanges)', () => {
    const track = createTrack({
      instrumentId: 'piano',
      staves: [
        { id: 's1', clef: 'treble', voices: [] },
        { id: 's2', clef: 'bass', voices: [] },
      ],
    });
    const result = getTrackStaveInfo([track]);

    expect(result[0].pitchRanges).toHaveLength(2);
    // Treble: C4 (MIDI 60) to C7 (MIDI 96)
    expect(result[0].pitchRanges[0]).toEqual({ low: 60, high: 96 });
    // Bass: C1 (MIDI 24) to C4 (MIDI 60)
    expect(result[0].pitchRanges[1]).toEqual({ low: 24, high: 60 });
  });

  it('returns writtenRange pitch ranges for single-staff instruments', () => {
    const track = createTrack({
      instrumentId: 'violin',
      staves: [{ id: 's1', clef: 'treble', voices: [] }],
    });
    const result = getTrackStaveInfo([track]);

    expect(result[0].pitchRanges).toHaveLength(1);
    // Violin: G3 (MIDI 55) to E7 (MIDI 100)
    expect(result[0].pitchRanges[0]).toEqual({ low: 55, high: 100 });
  });

  it('returns undefined pitch ranges for unknown instruments', () => {
    const track = createTrack({
      instrumentId: undefined,
      staves: [{ id: 's1', clef: 'treble', voices: [] }],
    });
    const result = getTrackStaveInfo([track]);

    expect(result[0].pitchRanges).toHaveLength(1);
    expect(result[0].pitchRanges[0]).toBeUndefined();
  });
});

describe('getTrackMeasures', () => {
  it('returns empty array for track with no measures', () => {
    const track = createTrack();
    const result = getTrackMeasures(track);

    expect(result).toEqual([]);
  });

  it('returns measures from staves structure', () => {
    const track = createTrack({
      staves: [{
        id: 's1',
        clef: 'treble',
        voices: [{
          id: 'v1',
          measures: [createMeasure(2), createMeasure(3)],
        }],
      }],
    });
    const result = getTrackMeasures(track);

    expect(result).toHaveLength(2);
    expect(result[0].elements).toHaveLength(2);
    expect(result[1].elements).toHaveLength(3);
  });

  it('falls back to parts structure', () => {
    const track = createTrack();
    track.parts[0].voices[0].measures = [createMeasure(4)];
    const result = getTrackMeasures(track);

    expect(result).toHaveLength(1);
    expect(result[0].elements).toHaveLength(4);
  });

  it('returns stave with most measures in multi-stave track', () => {
    const track = createTrack({
      staves: [
        {
          id: 's-treble',
          clef: 'treble',
          voices: [{
            id: 'v1',
            measures: [createMeasure(2, 0)],
          }],
        },
        {
          id: 's-bass',
          clef: 'bass',
          voices: [{
            id: 'v2',
            measures: [createMeasure(2, 0), createMeasure(3, 1), createMeasure(1, 2)],
          }],
        },
      ],
    });
    const result = getTrackMeasures(track);

    // Bass has 3 measures, treble has 1 — should return 3
    expect(result).toHaveLength(3);
  });

  it('returns treble measures when treble has more than bass', () => {
    const track = createTrack({
      staves: [
        {
          id: 's-treble',
          clef: 'treble',
          voices: [{
            id: 'v1',
            measures: [createMeasure(2, 0), createMeasure(2, 1)],
          }],
        },
        {
          id: 's-bass',
          clef: 'bass',
          voices: [{
            id: 'v2',
            measures: [createMeasure(2, 0)],
          }],
        },
      ],
    });
    const result = getTrackMeasures(track);

    expect(result).toHaveLength(2);
  });

  it('handles stave with empty voices', () => {
    const track = createTrack({
      staves: [
        {
          id: 's-treble',
          clef: 'treble',
          voices: [{
            id: 'v1',
            measures: [createMeasure(2, 0)],
          }],
        },
        {
          id: 's-bass',
          clef: 'bass',
          voices: [],
        },
      ],
    });
    const result = getTrackMeasures(track);

    expect(result).toHaveLength(1);
  });
});

describe('getMaxMeasuresAcrossTracks', () => {
  it('returns empty array for empty tracks', () => {
    const result = getMaxMeasuresAcrossTracks([]);
    expect(result).toEqual([]);
  });

  it('returns measures from track with most measures', () => {
    const track1 = createTrack({ id: 't1' });
    track1.parts[0].voices[0].measures = [createMeasure(1)];

    const track2 = createTrack({ id: 't2' });
    track2.parts[0].voices[0].measures = [createMeasure(1), createMeasure(2), createMeasure(3)];

    const result = getMaxMeasuresAcrossTracks([track1, track2]);

    expect(result).toHaveLength(3);
  });
});

describe('groupMeasuresIntoRows', () => {
  it('returns single row with placeholder for no measures (empty stave)', () => {
    // The function intentionally returns at least one row to render an empty stave
    const result = groupMeasuresIntoRows([], 800);
    expect(result).toHaveLength(1);
    expect(result[0].measureIndices).toEqual([0]);
  });

  it('groups measures into single row when they fit', () => {
    const measures = [createMeasure(2), createMeasure(2)];
    const result = groupMeasuresIntoRows(measures, 1200);

    expect(result).toHaveLength(1);
    expect(result[0].measureIndices).toEqual([0, 1]);
  });

  it('splits measures into multiple rows when too wide', () => {
    // Create many measures to force multiple rows
    const measures = Array(10).fill(null).map(() => createMeasure(4));
    const result = groupMeasuresIntoRows(measures, 600);

    expect(result.length).toBeGreaterThan(1);
  });

  it('justifies rows that are more than 60% full', () => {
    const measures = [createMeasure(2), createMeasure(2), createMeasure(2)];
    const result = groupMeasuresIntoRows(measures, 800);

    // Widths should sum to approximately the usable width
    const totalWidth = result[0].measureWidths.reduce((a, b) => a + b, 0);
    const usableWidth = 800 - DEFAULT_LAYOUT_CONFIG.margin * 2;

    // Should be close to usable width if justified
    expect(totalWidth).toBeGreaterThan(usableWidth * 0.9);
  });
});

describe('calculateSystemHeight', () => {
  it('calculates height for single track with one stave', () => {
    const trackInfo = [{ name: 'Track', clefs: ['treble' as const], pitchRanges: [undefined] }];
    const result = calculateSystemHeight(trackInfo);

    expect(result).toBe(DEFAULT_LAYOUT_CONFIG.staveHeight);
  });

  it('adds grand staff spacing for multi-stave track', () => {
    const trackInfo = [{ name: 'Piano', clefs: ['treble' as const, 'bass' as const], pitchRanges: [undefined, undefined] }];
    const result = calculateSystemHeight(trackInfo);

    expect(result).toBe(
      DEFAULT_LAYOUT_CONFIG.staveHeight + DEFAULT_LAYOUT_CONFIG.grandStaffSpacing
    );
  });

  it('adds track gap between multiple tracks', () => {
    const trackInfo = [
      { name: 'Track 1', clefs: ['treble' as const], pitchRanges: [undefined] },
      { name: 'Track 2', clefs: ['treble' as const], pitchRanges: [undefined] },
    ];
    const result = calculateSystemHeight(trackInfo);

    expect(result).toBe(
      DEFAULT_LAYOUT_CONFIG.staveHeight * 2 + DEFAULT_LAYOUT_CONFIG.trackGap
    );
  });
});

describe('DefaultLayoutEngine', () => {
  it('can be created via factory function', () => {
    const engine = createLayoutEngine();
    expect(engine).toBeInstanceOf(DefaultLayoutEngine);
  });

  it('calculates layout for simple composition', () => {
    const engine = new DefaultLayoutEngine();
    const composition = {
      id: 'comp-1',
      title: 'Test',
      tracks: [createTrack()],
      timeSignature: { numerator: 4, denominator: 4 },
      keySignature: { fifths: 0, mode: 'major' as const },
      tempo: 120,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add a measure to the track
    composition.tracks[0].parts[0].voices[0].measures = [createMeasure(4, 0)];

    const layout = engine.calculateLayout(composition, 800);

    expect(layout.width).toBe(800);
    expect(layout.rows.length).toBeGreaterThan(0);
    expect(layout.totalHeight).toBeGreaterThan(0);
    expect(layout.systemHeight).toBeGreaterThan(0);
  });

  it('calculates measure width', () => {
    const engine = new DefaultLayoutEngine();
    const elements: MeasureElement[] = [
      { id: 'n1', type: 'note', pitch: { step: 'C', octave: 4 }, duration: { numerator: 1, denominator: 4 } } as MeasureElement,
    ];

    const width = engine.calculateMeasureWidth(elements, true, 800);

    expect(width).toBeGreaterThan(0);
  });
});
