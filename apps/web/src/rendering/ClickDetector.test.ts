/**
 * Tests for ClickDetector functions.
 *
 * These tests cover the click detection logic that can be tested without
 * VexFlow DOM instantiation. The functions use geometric calculations
 * based on stave positions and line spacing.
 */
import { describe, it, expect } from 'vitest';
import {
  findStaveAtPosition,
  findNoteAtPosition,
  getPitchFromClick,
  DefaultClickDetector,
  createClickDetector,
} from './ClickDetector';
import type { CollectedNote } from './ClickDetector';
import type { StaveInfo } from '../types/renderer';
import type { Note } from 'types';

/**
 * Helper to create a StaveInfo object with sensible defaults.
 * Simulates a stave rendered at a given Y position.
 */
function createStaveInfo(overrides: Partial<StaveInfo> = {}): StaveInfo {
  const lineSpacing = 10; // Standard 10px between lines
  const topLineY = overrides.topLineY ?? 100;
  return {
    topLineY,
    bottomLineY: topLineY + lineSpacing * 4, // 4 spaces = 5 lines
    lineSpacing,
    clef: 'treble',
    trackId: 'track-1',
    trackIndex: 0,
    staveIndex: 0,
    ...overrides,
  };
}

/**
 * Helper to create a mock CollectedNote with a bounding box.
 */
function createCollectedNoteWithBounds(
  x: number,
  y: number,
  width: number,
  height: number,
  element?: Partial<Note>
): CollectedNote {
  const noteElement: Note = {
    id: `note-${Math.random().toString(36).substring(7)}`,
    type: 'note',
    pitch: { step: 'C', octave: 4, alter: 0 },
    duration: { numerator: 1, denominator: 4 },
    ...element,
  };

  return {
    staveNote: {
      getBoundingBox: () => ({
        getX: () => x,
        getY: () => y,
        getW: () => width,
        getH: () => height,
      }),
    },
    element: noteElement,
    globalBeat: 0,
    rowIndex: 0,
  };
}

describe('findStaveAtPosition', () => {
  describe('basic detection', () => {
    it('returns null for empty staves array', () => {
      const result = findStaveAtPosition(100, []);
      expect(result).toBeNull();
    });

    it('returns stave when click is within stave bounds', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      const result = findStaveAtPosition(120, [stave]); // Click on middle of stave
      expect(result).toBe(stave);
    });

    it('returns stave when click is on top line', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      const result = findStaveAtPosition(100, [stave]); // Click exactly on top line
      expect(result).toBe(stave);
    });

    it('returns stave when click is on bottom line', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      // bottomLineY = 100 + 10 * 4 = 140
      const result = findStaveAtPosition(140, [stave]); // Click exactly on bottom line
      expect(result).toBe(stave);
    });

    it('returns null when click is outside all stave bounds', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      // With LEDGER_LINE_RANGE = 6, bounds extend:
      // Top: 100 - 10 * 6 = 40
      // Bottom: 140 + 10 * 6 = 200
      const result = findStaveAtPosition(300, [stave]); // Click far below
      expect(result).toBeNull();
    });
  });

  describe('ledger line range', () => {
    it('returns stave when click is in ledger line range above', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      // Top bound = 100 - 10 * LEDGER_LINE_RANGE = 100 - 60 = 40
      const result = findStaveAtPosition(50, [stave]); // Click above top line but within range
      expect(result).toBe(stave);
    });

    it('returns stave when click is in ledger line range below', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      // Bottom bound = 140 + 10 * LEDGER_LINE_RANGE = 140 + 60 = 200
      const result = findStaveAtPosition(190, [stave]); // Click below bottom line but within range
      expect(result).toBe(stave);
    });

    it('returns null when click is outside ledger line range', () => {
      const stave = createStaveInfo({ topLineY: 100 });
      // Top bound = 40, click at 30 is outside
      const result = findStaveAtPosition(30, [stave]);
      expect(result).toBeNull();
    });
  });

  describe('multiple staves', () => {
    it('returns correct stave from multiple staves', () => {
      const stave1 = createStaveInfo({
        topLineY: 50,
        trackId: 'track-1',
        staveIndex: 0,
      });
      const stave2 = createStaveInfo({
        topLineY: 200,
        trackId: 'track-2',
        staveIndex: 0,
      });
      const staves = [stave1, stave2];

      // Click on first stave
      expect(findStaveAtPosition(70, staves)).toBe(stave1);

      // Click on second stave
      expect(findStaveAtPosition(220, staves)).toBe(stave2);
    });

    it('returns first matching stave when regions overlap', () => {
      // Create two staves with overlapping click regions
      const stave1 = createStaveInfo({
        topLineY: 100,
        trackId: 'track-1',
      });
      const stave2 = createStaveInfo({
        topLineY: 150, // Close enough that ledger ranges might overlap
        trackId: 'track-2',
      });
      const staves = [stave1, stave2];

      // Click in potential overlap zone - should return first match
      const result = findStaveAtPosition(160, staves);
      // stave1 bottom = 140, ledger range extends to 200
      // stave2 top = 150, ledger range extends up to 90
      // Both include 160, should return first
      expect(result).toBe(stave1);
    });

    it('handles grand staff (piano with treble and bass)', () => {
      const trebleStave = createStaveInfo({
        topLineY: 100,
        trackId: 'piano',
        clef: 'treble',
        staveIndex: 0,
      });
      const bassStave = createStaveInfo({
        topLineY: 200,
        trackId: 'piano',
        clef: 'bass',
        staveIndex: 1,
      });
      const staves = [trebleStave, bassStave];

      // Click on treble stave
      const trebleResult = findStaveAtPosition(110, staves);
      expect(trebleResult?.clef).toBe('treble');
      expect(trebleResult?.staveIndex).toBe(0);

      // Click on bass stave
      const bassResult = findStaveAtPosition(220, staves);
      expect(bassResult?.clef).toBe('bass');
      expect(bassResult?.staveIndex).toBe(1);
    });
  });
});

describe('findNoteAtPosition', () => {
  describe('basic detection', () => {
    it('returns null for empty notes array', () => {
      const result = findNoteAtPosition(100, 100, []);
      expect(result).toBeNull();
    });

    it('returns note when click is within note bounding box', () => {
      const note = createCollectedNoteWithBounds(50, 50, 20, 30);
      const result = findNoteAtPosition(60, 65, [note]); // Click inside box
      expect(result).toBe(note);
    });

    it('returns null when click is outside all note bounding boxes', () => {
      const note = createCollectedNoteWithBounds(50, 50, 20, 30);
      const result = findNoteAtPosition(200, 200, [note]); // Click far outside
      expect(result).toBeNull();
    });
  });

  describe('click padding', () => {
    it('returns note when click is within padding of bounding box', () => {
      const note = createCollectedNoteWithBounds(50, 50, 20, 30);
      // Box is 50-70 x 50-80, padding adds 5px each side
      // So effective box is 45-75 x 45-85
      const result = findNoteAtPosition(47, 52, [note]); // Click just outside left edge but within padding
      expect(result).toBe(note);
    });

    it('returns note when click is on right edge with padding', () => {
      const note = createCollectedNoteWithBounds(50, 50, 20, 30);
      // Box right edge is 70, padding extends to 75
      const result = findNoteAtPosition(73, 60, [note]); // Click just past right edge
      expect(result).toBe(note);
    });
  });

  describe('multiple notes', () => {
    it('returns first matching note when click is on note', () => {
      const notes = [
        createCollectedNoteWithBounds(50, 50, 20, 30),
        createCollectedNoteWithBounds(100, 50, 20, 30),
        createCollectedNoteWithBounds(150, 50, 20, 30),
      ];
      const result = findNoteAtPosition(110, 60, notes); // Click on second note
      expect(result).toBe(notes[1]);
    });

    it('returns first note when multiple notes overlap', () => {
      const notes = [
        createCollectedNoteWithBounds(50, 50, 30, 30), // 50-80
        createCollectedNoteWithBounds(60, 50, 30, 30), // 60-90 (overlaps with first)
      ];
      const result = findNoteAtPosition(70, 60, notes); // Click in overlap zone
      expect(result).toBe(notes[0]); // Should return first match
    });
  });

  describe('notes with different sizes', () => {
    it('handles notes with different widths', () => {
      const narrowNote = createCollectedNoteWithBounds(50, 50, 10, 30);
      const wideNote = createCollectedNoteWithBounds(100, 50, 50, 30);
      const notes = [narrowNote, wideNote];

      // Click on narrow note
      expect(findNoteAtPosition(55, 60, notes)).toBe(narrowNote);

      // Click on wide note
      expect(findNoteAtPosition(130, 60, notes)).toBe(wideNote);

      // Click between notes
      expect(findNoteAtPosition(80, 60, notes)).toBeNull();
    });

    it('handles notes with different heights', () => {
      const shortNote = createCollectedNoteWithBounds(50, 50, 20, 20);
      const tallNote = createCollectedNoteWithBounds(100, 50, 20, 60);
      const notes = [shortNote, tallNote];

      // Click on short note (within height)
      expect(findNoteAtPosition(60, 60, notes)).toBe(shortNote);

      // Click below short note but where tall note would be
      expect(findNoteAtPosition(60, 100, notes)).toBeNull();

      // Click on tall note lower region
      expect(findNoteAtPosition(110, 100, notes)).toBe(tallNote);
    });
  });

  describe('error handling', () => {
    it('handles notes with getBoundingBox that throws', () => {
      const badNote: CollectedNote = {
        staveNote: {
          getBoundingBox: () => {
            throw new Error('Not rendered');
          },
        },
        element: {
          id: 'bad-note',
          type: 'note',
          pitch: { step: 'C', octave: 4 },
          duration: { numerator: 1, denominator: 4 },
        } as Note,
        globalBeat: 0,
        rowIndex: 0,
      };
      const goodNote = createCollectedNoteWithBounds(100, 50, 20, 30);

      // Should skip bad note and find good note
      const result = findNoteAtPosition(110, 60, [badNote, goodNote]);
      expect(result).toBe(goodNote);
    });

    it('handles notes with null bounding box', () => {
      const nullBboxNote: CollectedNote = {
        staveNote: {
          getBoundingBox: () => null,
        },
        element: {
          id: 'null-bbox-note',
          type: 'note',
          pitch: { step: 'C', octave: 4 },
          duration: { numerator: 1, denominator: 4 },
        } as Note,
        globalBeat: 0,
        rowIndex: 0,
      };
      const goodNote = createCollectedNoteWithBounds(100, 50, 20, 30);

      // Should skip null bbox note and find good note
      const result = findNoteAtPosition(110, 60, [nullBboxNote, goodNote]);
      expect(result).toBe(goodNote);
    });
  });
});

describe('getPitchFromClick', () => {
  describe('treble clef', () => {
    it('returns null when click is outside all staves', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      const result = getPitchFromClick(500, [stave]); // Far below
      expect(result).toBeNull();
    });

    it('returns correct pitch for middle line (B4)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      // Middle line = line 2 = topLineY + lineSpacing * 2 = 120
      const result = getPitchFromClick(120, [stave]);
      expect(result).toEqual({ step: 'B', octave: 4, alter: 0 });
    });

    it('returns correct pitch for top line (F5)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      // Top line = line 0 = topLineY = 100
      const result = getPitchFromClick(100, [stave]);
      expect(result).toEqual({ step: 'F', octave: 5, alter: 0 });
    });

    it('returns correct pitch for bottom line (E4)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      // Bottom line = line 4 = topLineY + lineSpacing * 4 = 140
      const result = getPitchFromClick(140, [stave]);
      expect(result).toEqual({ step: 'E', octave: 4, alter: 0 });
    });

    it('returns correct pitch for space between lines (E5 between lines 0-1)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      // Space between line 0 and 1 = position 0.5 = 100 + 5 = 105
      const result = getPitchFromClick(105, [stave]);
      expect(result).toEqual({ step: 'E', octave: 5, alter: 0 });
    });

    it('returns correct pitch for middle C (ledger line below)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      // Middle C is at position 5 = 100 + 50 = 150
      const result = getPitchFromClick(150, [stave]);
      expect(result).toEqual({ step: 'C', octave: 4, alter: 0 });
    });
  });

  describe('bass clef', () => {
    it('returns correct pitch for middle line (D3)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'bass' });
      // Middle line = 120
      const result = getPitchFromClick(120, [stave]);
      expect(result).toEqual({ step: 'D', octave: 3, alter: 0 });
    });

    it('returns correct pitch for top line (A3)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'bass' });
      const result = getPitchFromClick(100, [stave]);
      expect(result).toEqual({ step: 'A', octave: 3, alter: 0 });
    });

    it('returns correct pitch for bottom line (G2)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'bass' });
      // Bottom line = 140
      const result = getPitchFromClick(140, [stave]);
      expect(result).toEqual({ step: 'G', octave: 2, alter: 0 });
    });
  });

  describe('alto clef', () => {
    it('returns correct pitch for middle line (C4 - middle C)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'alto' });
      const result = getPitchFromClick(120, [stave]);
      expect(result).toEqual({ step: 'C', octave: 4, alter: 0 });
    });

    it('returns correct pitch for top line (G4)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'alto' });
      const result = getPitchFromClick(100, [stave]);
      expect(result).toEqual({ step: 'G', octave: 4, alter: 0 });
    });
  });

  describe('tenor clef', () => {
    it('returns correct pitch for middle line (A3)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'tenor' });
      const result = getPitchFromClick(120, [stave]);
      expect(result).toEqual({ step: 'A', octave: 3, alter: 0 });
    });

    it('returns correct pitch for line 1 (C4 - middle C)', () => {
      const stave = createStaveInfo({ topLineY: 100, clef: 'tenor' });
      // Line 1 = 100 + 10 = 110
      const result = getPitchFromClick(110, [stave]);
      expect(result).toEqual({ step: 'C', octave: 4, alter: 0 });
    });
  });

  describe('multi-stave handling', () => {
    it('returns pitch for correct stave in grand staff', () => {
      const trebleStave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        trackId: 'piano',
        staveIndex: 0,
      });
      const bassStave = createStaveInfo({
        topLineY: 250,
        clef: 'bass',
        trackId: 'piano',
        staveIndex: 1,
      });
      const staves = [trebleStave, bassStave];

      // Click on treble staff middle line (B4)
      const trebleResult = getPitchFromClick(120, staves);
      expect(trebleResult).toEqual({ step: 'B', octave: 4, alter: 0 });

      // Click on bass staff middle line (D3)
      const bassResult = getPitchFromClick(270, staves);
      expect(bassResult).toEqual({ step: 'D', octave: 3, alter: 0 });
    });
  });

  describe('pitch range clamping', () => {
    it('returns pitch when within stave pitchRange', () => {
      // Treble stave with range C4-C7 (MIDI 60-96)
      const stave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        pitchRange: { low: 60, high: 96 },
      });
      // Middle line B4 (MIDI 71) is within range
      const result = getPitchFromClick(120, [stave]);
      expect(result).toEqual({ step: 'B', octave: 4, alter: 0 });
    });

    it('returns null when pitch is below stave pitchRange', () => {
      // Treble stave with range C4-C7 (MIDI 60-96)
      const stave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        pitchRange: { low: 60, high: 96 },
      });
      // Click far below staff to get a pitch below C4
      // Position 5.5 = B3 (MIDI 59), which is below C4 (MIDI 60)
      const clickY = 100 + 10 * 5.5; // 155
      const result = getPitchFromClick(clickY, [stave]);
      expect(result).toBeNull();
    });

    it('returns null when pitch is above stave pitchRange', () => {
      // Bass stave with range C1-C4 (MIDI 24-60)
      const stave = createStaveInfo({
        topLineY: 100,
        clef: 'bass',
        pitchRange: { low: 24, high: 60 },
      });
      // Click far above staff to get a pitch above C4
      // Position -1.5 in bass clef = C4 is at position -5, so -5.5 = D4
      // Actually bass top line (pos 0) = A3, pos -1 = B3, pos -1.5 = C4
      // pos -2 = D4 (MIDI 62), above C4 (MIDI 60)
      const clickY = 100 + 10 * -2; // 80
      const result = getPitchFromClick(clickY, [stave]);
      expect(result).toBeNull();
    });

    it('returns pitch at range boundaries', () => {
      // Treble stave with range C4-C7 (MIDI 60-96)
      const stave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        pitchRange: { low: 60, high: 96 },
      });
      // C4 is at line position 5 in treble clef (MIDI 60, the low boundary)
      const clickY = 100 + 10 * 5; // 150
      const result = getPitchFromClick(clickY, [stave]);
      expect(result).toEqual({ step: 'C', octave: 4, alter: 0 });
    });

    it('does not clamp when pitchRange is undefined', () => {
      // Stave without pitchRange (single-staff instrument like violin)
      const stave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        // No pitchRange
      });
      // Click on ledger line below staff — should still return pitch
      const clickY = 100 + 10 * 6; // 160, which is A3
      const result = getPitchFromClick(clickY, [stave]);
      expect(result).toEqual({ step: 'A', octave: 3, alter: 0 });
    });

    it('clamps each stave independently in grand staff', () => {
      const trebleStave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        trackId: 'piano',
        staveIndex: 0,
        pitchRange: { low: 60, high: 96 }, // C4-C7
      });
      const bassStave = createStaveInfo({
        topLineY: 250,
        clef: 'bass',
        trackId: 'piano',
        staveIndex: 1,
        pitchRange: { low: 24, high: 60 }, // C1-C4
      });
      const staves = [trebleStave, bassStave];

      // Treble middle line B4 — within range
      expect(getPitchFromClick(120, staves)).toEqual({ step: 'B', octave: 4, alter: 0 });

      // Bass middle line D3 — within range
      expect(getPitchFromClick(270, staves)).toEqual({ step: 'D', octave: 3, alter: 0 });

      // Treble below range: B3 at position 5.5 = 100 + 55 = 155
      expect(getPitchFromClick(155, staves)).toBeNull();
    });
  });
});

describe('DefaultClickDetector', () => {
  it('can be created via factory function', () => {
    const detector = createClickDetector();
    expect(detector).toBeInstanceOf(DefaultClickDetector);
  });

  describe('findTarget', () => {
    it('returns none when click is outside all staves', () => {
      const detector = new DefaultClickDetector();
      const stave = createStaveInfo({ topLineY: 100 });
      const result = detector.findTarget(50, 500, [], [stave]);
      expect(result.type).toBe('none');
    });

    it('returns staff click with pitch when clicking on stave', () => {
      const detector = new DefaultClickDetector();
      const stave = createStaveInfo({
        topLineY: 100,
        clef: 'treble',
        trackId: 'track-1',
        staveIndex: 0,
      });
      const result = detector.findTarget(50, 120, [], [stave]);
      expect(result.type).toBe('staff');
      expect(result.trackId).toBe('track-1');
      expect(result.staveIndex).toBe(0);
      expect(result.pitch).toEqual({ step: 'B', octave: 4, alter: 0 });
    });

    it('includes trackId and staveIndex for multi-track compositions', () => {
      const detector = new DefaultClickDetector();
      const stave = createStaveInfo({
        topLineY: 100,
        trackId: 'violin-track',
        trackIndex: 1,
        staveIndex: 0,
      });
      const result = detector.findTarget(50, 120, [], [stave]);
      expect(result.trackId).toBe('violin-track');
      expect(result.staveIndex).toBe(0);
    });
  });

  describe('positionToPitch', () => {
    it('delegates to getPitchFromClick', () => {
      const detector = new DefaultClickDetector();
      const stave = createStaveInfo({ topLineY: 100, clef: 'treble' });
      const result = detector.positionToPitch(120, [stave]);
      expect(result).toEqual({ step: 'B', octave: 4, alter: 0 });
    });

    it('returns null when position is outside staves', () => {
      const detector = new DefaultClickDetector();
      const stave = createStaveInfo({ topLineY: 100 });
      const result = detector.positionToPitch(500, [stave]);
      expect(result).toBeNull();
    });
  });
});
