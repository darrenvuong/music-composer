import { describe, it, expect, vi } from 'vitest';
import { elementToStaveNote } from './vexflowHelpers';
import type { Note, Rest } from 'types';

// Mock vexflow to avoid canvas requirements in tests
vi.mock('vexflow', () => {
  const mockSetStyle = vi.fn();
  const mockAddModifier = vi.fn().mockReturnThis();

  class MockStaveNote {
    private style: { fillStyle?: string; strokeStyle?: string } | null = null;
    setStyle = (style: { fillStyle?: string; strokeStyle?: string }) => {
      this.style = style;
      mockSetStyle(style);
    };
    addModifier = mockAddModifier;
    getStyle = () => this.style;
  }

  return {
    StaveNote: MockStaveNote,
    Dot: vi.fn(),
    Articulation: vi.fn(),
    Annotation: vi.fn().mockImplementation(() => ({
      setVerticalJustification: vi.fn().mockReturnThis(),
      setFont: vi.fn().mockReturnThis(),
    })),
    AnnotationVerticalJustify: { BOTTOM: 1 },
    GraceNote: vi.fn(),
    GraceNoteGroup: vi.fn(),
  };
});

// Mock music-renderer utils
vi.mock('music-renderer/src/utils/dataToVexFlow', () => ({
  durationToVexFlow: () => 'q',
  pitchToVexFlowKey: () => 'c/4',
}));

describe('elementToStaveNote highlighting', () => {
  const createNote = (id: string): Note => ({
    id,
    type: 'note',
    pitch: { step: 'C', octave: 4, alter: 0 },
    duration: { numerator: 1, denominator: 4 },
  });

  const createRest = (id: string): Rest => ({
    id,
    type: 'rest',
    duration: { numerator: 1, denominator: 4 },
  });

  describe('multi-note highlighting with Set', () => {
    it('applies highlight style when note ID is in the Set', () => {
      const note = createNote('note-1');
      const highlightedIds = new Set(['note-1', 'note-2']);

      const staveNote = elementToStaveNote(note, 'treble', highlightedIds);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } }).getStyle();

      expect(style).not.toBeNull();
      expect(style?.fillStyle).toBe('#2196F3'); // HIGHLIGHT_COLOR
    });

    it('does not apply highlight when note ID is not in the Set', () => {
      const note = createNote('note-3');
      const highlightedIds = new Set(['note-1', 'note-2']);

      const staveNote = elementToStaveNote(note, 'treble', highlightedIds);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });

    it('handles empty Set (no highlights)', () => {
      const note = createNote('note-1');
      const highlightedIds = new Set<string>();

      const staveNote = elementToStaveNote(note, 'treble', highlightedIds);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });

    it('handles undefined highlightedIds', () => {
      const note = createNote('note-1');

      const staveNote = elementToStaveNote(note, 'treble', undefined);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });

    it('handles note without ID', () => {
      // Intentionally omit id to test edge case
      const note = {
        type: 'note',
        pitch: { step: 'C', octave: 4, alter: 0 },
        duration: { numerator: 1, denominator: 4 },
      } as Note;
      const highlightedIds = new Set(['note-1']);

      // Should not throw and should not highlight
      const staveNote = elementToStaveNote(note, 'treble', highlightedIds);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });
  });

  describe('selection takes precedence over highlight', () => {
    it('applies selection style when both selected and highlighted', () => {
      const note = createNote('note-1');
      const attackingIds = new Set(['note-1']);
      const sustainingIds = new Set<string>();
      const selectedId = 'note-1';

      const staveNote = elementToStaveNote(note, 'treble', attackingIds, sustainingIds, selectedId);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } }).getStyle();

      expect(style?.fillStyle).toBe('#ff5722'); // SELECTED_COLOR, not highlight
    });

    it('applies highlight when highlighted but not selected', () => {
      const note = createNote('note-1');
      const attackingIds = new Set(['note-1']);
      const sustainingIds = new Set<string>();
      const selectedId = 'note-2'; // different note selected

      const staveNote = elementToStaveNote(note, 'treble', attackingIds, sustainingIds, selectedId);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } }).getStyle();

      expect(style?.fillStyle).toBe('#2196F3'); // HIGHLIGHT_COLOR (attack phase)
    });
  });

  describe('works with different element types', () => {
    it('highlights rests correctly', () => {
      const rest = createRest('rest-1');
      const highlightedIds = new Set(['rest-1']);

      const staveNote = elementToStaveNote(rest, 'treble', highlightedIds);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } }).getStyle();

      expect(style?.fillStyle).toBe('#2196F3');
    });
  });
});
