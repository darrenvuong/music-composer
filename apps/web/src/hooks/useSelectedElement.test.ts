/**
 * Tests for useSelectedElement: composition traversal + selected-element queries.
 *
 * The hook itself is plain — useCallback wrappers around three pure lookups.
 * These tests focus on the traversal behavior (which is the part that's
 * easy to subtly break when the composition shape evolves).
 */

import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSelectedElement } from './useSelectedElement';
import {
  createComposition,
  createTrack,
  createStave,
  createVoice,
  createMeasure,
  createNote,
  createTuplet,
  pitch,
} from 'music-engine';
import type { Composition } from 'types';

function buildComposition(): {
  composition: Composition;
  noteId: string;
  tupletNoteId: string;
} {
  const note = createNote(pitch('C', 4));
  const t1 = createNote(pitch('D', 4));
  const t2 = createNote(pitch('E', 4));
  const tuplet = createTuplet([t1, t2]);

  const measure = createMeasure(1, [note, tuplet]);
  const voice = createVoice([measure]);
  const stave = { ...createStave('treble'), voices: [voice] };
  const track = createTrack('piano', 'Piano', { staves: [stave] });
  const composition = createComposition('Test', { tracks: [track] });

  return { composition, noteId: note.id, tupletNoteId: t1.id };
}

describe('useSelectedElement.findSelectedElement', () => {
  it('returns null when selectedElementId is null', () => {
    const { composition } = buildComposition();
    const { result } = renderHook(() =>
      useSelectedElement(null, composition)
    );
    expect(result.current.findSelectedElement()).toBeNull();
  });

  it('returns null when composition is null', () => {
    const { result } = renderHook(() =>
      useSelectedElement('any-id', null)
    );
    expect(result.current.findSelectedElement()).toBeNull();
  });

  it('returns null when the id does not match anything', () => {
    const { composition } = buildComposition();
    const { result } = renderHook(() =>
      useSelectedElement('does-not-exist', composition)
    );
    expect(result.current.findSelectedElement()).toBeNull();
  });

  it('finds a top-level note in a measure', () => {
    const { composition, noteId } = buildComposition();
    const { result } = renderHook(() =>
      useSelectedElement(noteId, composition)
    );
    const found = result.current.findSelectedElement();
    expect(found?.id).toBe(noteId);
    expect(found?.type).toBe('note');
  });

  it('recurses into tuplets to find a nested note', () => {
    const { composition, tupletNoteId } = buildComposition();
    const { result } = renderHook(() =>
      useSelectedElement(tupletNoteId, composition)
    );
    const found = result.current.findSelectedElement();
    expect(found?.id).toBe(tupletNoteId);
    expect(found?.type).toBe('note');
  });
});

describe('useSelectedElement.getArticulations', () => {
  it('returns the articulations array when set on the element', () => {
    const note = createNote(pitch('C', 4));
    note.articulations = ['staccato', 'accent'];
    const measure = createMeasure(1, [note]);
    const voice = createVoice([measure]);
    const stave = { ...createStave('treble'), voices: [voice] };
    const track = createTrack('piano', 'Piano', { staves: [stave] });
    const composition = createComposition('T', { tracks: [track] });

    const { result } = renderHook(() =>
      useSelectedElement(note.id, composition)
    );
    expect(result.current.getArticulations()).toEqual(['staccato', 'accent']);
  });

  it('returns an empty array when no element is selected', () => {
    const { composition } = buildComposition();
    const { result } = renderHook(() => useSelectedElement(null, composition));
    expect(result.current.getArticulations()).toEqual([]);
  });

  it('returns an empty array when the element has no articulations field', () => {
    const { composition, noteId } = buildComposition(); // note created without articulations
    const { result } = renderHook(() =>
      useSelectedElement(noteId, composition)
    );
    expect(result.current.getArticulations()).toEqual([]);
  });
});

describe('useSelectedElement.getDynamic', () => {
  it('returns the dynamic when set on the element', () => {
    const note = createNote(pitch('C', 4));
    note.dynamic = 'mf';
    const measure = createMeasure(1, [note]);
    const voice = createVoice([measure]);
    const stave = { ...createStave('treble'), voices: [voice] };
    const track = createTrack('piano', 'Piano', { staves: [stave] });
    const composition = createComposition('T', { tracks: [track] });

    const { result } = renderHook(() =>
      useSelectedElement(note.id, composition)
    );
    expect(result.current.getDynamic()).toBe('mf');
  });

  it('returns null when no element is selected', () => {
    const { composition } = buildComposition();
    const { result } = renderHook(() => useSelectedElement(null, composition));
    expect(result.current.getDynamic()).toBeNull();
  });

  it('returns null when the element has no dynamic field', () => {
    const { composition, noteId } = buildComposition();
    const { result } = renderHook(() =>
      useSelectedElement(noteId, composition)
    );
    expect(result.current.getDynamic()).toBeNull();
  });
});
