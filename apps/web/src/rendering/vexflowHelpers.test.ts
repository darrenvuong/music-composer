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

describe('elementToStaveNote', () => {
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

  describe('selection styling', () => {
    it('applies selection style when element is selected', () => {
      const note = createNote('note-1');
      const staveNote = elementToStaveNote(note, 'treble', 'note-1');
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } }).getStyle();

      expect(style?.fillStyle).toBe('#ff5722'); // SELECTED_COLOR
    });

    it('does not apply style when element is not selected', () => {
      const note = createNote('note-1');
      const staveNote = elementToStaveNote(note, 'treble', 'note-2');
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });

    it('handles undefined selectedId', () => {
      const note = createNote('note-1');
      const staveNote = elementToStaveNote(note, 'treble', undefined);
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });

    it('handles note without ID', () => {
      const note = {
        type: 'note',
        pitch: { step: 'C', octave: 4, alter: 0 },
        duration: { numerator: 1, denominator: 4 },
      } as Note;

      const staveNote = elementToStaveNote(note, 'treble', 'note-1');
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();

      expect(style).toBeNull();
    });
  });

  describe('works with different element types', () => {
    it('creates StaveNote for rest', () => {
      const rest = createRest('rest-1');
      const staveNote = elementToStaveNote(rest, 'treble');
      expect(staveNote).toBeDefined();
    });

    it('no style applied without selection', () => {
      const note = createNote('note-1');
      const staveNote = elementToStaveNote(note, 'treble');
      const style = (staveNote as unknown as { getStyle: () => { fillStyle?: string } | null }).getStyle();
      expect(style).toBeNull();
    });
  });
});
