/**
 * Tests for VexFlowRenderer helper functions.
 *
 * These tests cover the pure functions that don't require VexFlow DOM instantiation.
 * Integration tests with VexFlow rendering context are out of scope here.
 */
import { describe, it, expect } from 'vitest';
import { countRenderedNotes } from './VexFlowRenderer';
import type { CollectedNote } from './ClickDetector';
import type { NoteElement, Note, Chord, Rest } from 'types';

/**
 * Helper to create a minimal Note element.
 */
function createNote(overrides: Partial<Note> = {}): Note {
  return {
    id: `note-${Math.random().toString(36).substring(7)}`,
    type: 'note',
    pitch: { step: 'C', octave: 4, alter: 0 },
    duration: { numerator: 1, denominator: 4 },
    ...overrides,
  };
}

/**
 * Helper to create a minimal Rest element.
 */
function createRest(overrides: Partial<Rest> = {}): Rest {
  return {
    id: `rest-${Math.random().toString(36).substring(7)}`,
    type: 'rest',
    duration: { numerator: 1, denominator: 4 },
    ...overrides,
  };
}

/**
 * Helper to create a minimal Chord element.
 */
function createChord(noteCount: number, overrides: Partial<Chord> = {}): Chord {
  const notes: Note[] = [];
  for (let i = 0; i < noteCount; i++) {
    notes.push(createNote({ id: `chord-note-${i}` }));
  }
  return {
    id: `chord-${Math.random().toString(36).substring(7)}`,
    type: 'chord',
    notes,
    duration: { numerator: 1, denominator: 4 },
    ...overrides,
  };
}

/**
 * Helper to create a CollectedNote from a NoteElement.
 * The staveNote is mocked as null since we don't need VexFlow for these tests.
 */
function createCollectedNote(element: NoteElement, overrides: Partial<CollectedNote> = {}): CollectedNote {
  return {
    staveNote: null as unknown as CollectedNote['staveNote'],
    element,
    globalBeat: 0,
    rowIndex: 0,
    ...overrides,
  };
}

describe('countRenderedNotes', () => {
  describe('basic counting', () => {
    it('returns 0 for empty array', () => {
      const result = countRenderedNotes([]);
      expect(result).toBe(0);
    });

    it('counts single note as 1', () => {
      const note = createNote();
      const collected = [createCollectedNote(note)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(1);
    });

    it('counts multiple notes correctly', () => {
      const notes = [
        createCollectedNote(createNote()),
        createCollectedNote(createNote()),
        createCollectedNote(createNote()),
      ];
      const result = countRenderedNotes(notes);
      expect(result).toBe(3);
    });
  });

  describe('rest handling', () => {
    it('does not count rests', () => {
      const rest = createRest();
      const collected = [createCollectedNote(rest)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(0);
    });

    it('counts notes but not rests in mixed array', () => {
      const collected = [
        createCollectedNote(createNote()),
        createCollectedNote(createRest()),
        createCollectedNote(createNote()),
        createCollectedNote(createRest()),
        createCollectedNote(createNote()),
      ];
      const result = countRenderedNotes(collected);
      expect(result).toBe(3);
    });

    it('returns 0 for array of only rests', () => {
      const collected = [
        createCollectedNote(createRest()),
        createCollectedNote(createRest()),
        createCollectedNote(createRest()),
      ];
      const result = countRenderedNotes(collected);
      expect(result).toBe(0);
    });
  });

  describe('chord handling', () => {
    it('counts chord notes separately (2-note chord = 2)', () => {
      const chord = createChord(2);
      const collected = [createCollectedNote(chord)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(2);
    });

    it('counts chord notes separately (3-note chord = 3)', () => {
      const chord = createChord(3);
      const collected = [createCollectedNote(chord)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(3);
    });

    it('counts chord notes separately (4-note chord = 4)', () => {
      const chord = createChord(4);
      const collected = [createCollectedNote(chord)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(4);
    });

    it('counts notes in multiple chords correctly', () => {
      const collected = [
        createCollectedNote(createChord(2)), // 2 notes
        createCollectedNote(createChord(3)), // 3 notes
      ];
      const result = countRenderedNotes(collected);
      expect(result).toBe(5);
    });

    it('counts mixed notes and chords correctly', () => {
      const collected = [
        createCollectedNote(createNote()),   // 1 note
        createCollectedNote(createChord(2)), // 2 notes
        createCollectedNote(createNote()),   // 1 note
      ];
      const result = countRenderedNotes(collected);
      expect(result).toBe(4);
    });
  });

  describe('tie handling', () => {
    it('does not count tieEnd notes (they are visual continuations)', () => {
      const tiedNote = createNote({ tieEnd: true });
      const collected = [createCollectedNote(tiedNote)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(0);
    });

    it('counts tieStart notes (they are the beginning of ties)', () => {
      const tieStartNote = createNote({ tieStart: true });
      const collected = [createCollectedNote(tieStartNote)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(1);
    });

    it('counts only tieStart in a tied pair', () => {
      const collected = [
        createCollectedNote(createNote({ tieStart: true })),
        createCollectedNote(createNote({ tieEnd: true })),
      ];
      const result = countRenderedNotes(collected);
      expect(result).toBe(1);
    });

    it('handles tie chain correctly (start -> middle -> end = 1)', () => {
      const collected = [
        createCollectedNote(createNote({ tieStart: true })),
        createCollectedNote(createNote({ tieStart: true, tieEnd: true })),
        createCollectedNote(createNote({ tieEnd: true })),
      ];
      const result = countRenderedNotes(collected);
      // First note: counted (no tieEnd)
      // Second note: not counted (has tieEnd)
      // Third note: not counted (has tieEnd)
      expect(result).toBe(1);
    });

    it('handles multiple separate ties', () => {
      const collected = [
        createCollectedNote(createNote({ tieStart: true })),
        createCollectedNote(createNote({ tieEnd: true })),
        createCollectedNote(createNote({ tieStart: true })),
        createCollectedNote(createNote({ tieEnd: true })),
      ];
      const result = countRenderedNotes(collected);
      // Two tied pairs = 2 counted notes (each tieStart, no tieEnds)
      expect(result).toBe(2);
    });
  });

  describe('complex scenarios', () => {
    it('handles mixed notes, rests, chords, and ties', () => {
      const collected = [
        createCollectedNote(createNote()),                    // 1
        createCollectedNote(createRest()),                    // 0 (rest)
        createCollectedNote(createChord(3)),                  // 3
        createCollectedNote(createNote({ tieStart: true })),  // 1
        createCollectedNote(createNote({ tieEnd: true })),    // 0 (tieEnd)
        createCollectedNote(createRest()),                    // 0 (rest)
        createCollectedNote(createChord(2)),                  // 2
        createCollectedNote(createNote()),                    // 1
      ];
      const result = countRenderedNotes(collected);
      expect(result).toBe(8); // 1 + 3 + 1 + 2 + 1 = 8
    });

    it('handles empty chord (edge case)', () => {
      const emptyChord: Chord = {
        id: 'empty-chord',
        type: 'chord',
        notes: [],
        duration: { numerator: 1, denominator: 4 },
      };
      const collected = [createCollectedNote(emptyChord)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(0);
    });

    it('handles single-note chord (edge case)', () => {
      const singleNoteChord = createChord(1);
      const collected = [createCollectedNote(singleNoteChord)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(1);
    });

    it('handles large number of elements', () => {
      const collected: CollectedNote[] = [];
      for (let i = 0; i < 100; i++) {
        collected.push(createCollectedNote(createNote()));
      }
      const result = countRenderedNotes(collected);
      expect(result).toBe(100);
    });
  });

  describe('element type fallback', () => {
    it('counts unknown element types as 1 (fallback behavior)', () => {
      // Create an element with an unknown type to test the else branch
      const unknownElement = {
        id: 'unknown-1',
        type: 'unknown' as never,
        duration: { numerator: 1, denominator: 4 },
      } as NoteElement;
      const collected = [createCollectedNote(unknownElement)];
      const result = countRenderedNotes(collected);
      expect(result).toBe(1);
    });
  });
});
