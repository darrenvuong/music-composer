/**
 * @jest-environment jsdom
 */
import { renderHook, act } from '@testing-library/react';
import { useNotationEditor } from '../hooks/useNotationEditor';
import { useCompositionStore, useEditorStore, useUIStore } from '../store';

// Reset stores before each test
beforeEach(() => {
  useCompositionStore.getState().setComposition(null);
  useEditorStore.getState().reset();
  useUIStore.getState().reset();
});

describe('useNotationEditor', () => {
  it('returns composition from composition store', () => {
    // Set up composition
    useCompositionStore.getState().setComposition({
      id: 'test-id',
      schemaVersion: 1,
      title: 'Test',
      tempo: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      keySignature: { fifths: 0, mode: 'major' },
      tracks: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const { result } = renderHook(() => useNotationEditor());
    expect(result.current.composition?.title).toBe('Test');
  });

  it('returns inputState with selectedDuration, isRestMode, isDotted, chordType', () => {
    const { result } = renderHook(() => useNotationEditor());

    expect(result.current.inputState).toHaveProperty('selectedDuration');
    expect(result.current.inputState).toHaveProperty('isRestMode');
    expect(result.current.inputState).toHaveProperty('isDotted');
    expect(result.current.inputState).toHaveProperty('chordType');
  });

  it('returns selection state with elementId and trackId', () => {
    const { result } = renderHook(() => useNotationEditor());

    expect(result.current.selection).toHaveProperty('elementId');
    expect(result.current.selection).toHaveProperty('trackId');
  });

  it('actions.setDuration updates selectedDuration', () => {
    const { result } = renderHook(() => useNotationEditor());

    act(() => {
      result.current.actions.setDuration({ numerator: 1, denominator: 8 });
    });

    expect(result.current.inputState.selectedDuration).toEqual({
      numerator: 1,
      denominator: 8,
    });
  });

  it('actions.toggleRestMode toggles isRestMode', () => {
    const { result } = renderHook(() => useNotationEditor());
    const initial = result.current.inputState.isRestMode;

    act(() => {
      result.current.actions.toggleRestMode();
    });

    expect(result.current.inputState.isRestMode).toBe(!initial);
  });

  it('actions.toggleDotted toggles isDotted', () => {
    const { result } = renderHook(() => useNotationEditor());
    const initial = result.current.inputState.isDotted;

    act(() => {
      result.current.actions.toggleDotted();
    });

    expect(result.current.inputState.isDotted).toBe(!initial);
  });

  it('returns tempo, timeSignature, keySignature from composition', () => {
    useCompositionStore.getState().setComposition({
      id: 'test-id',
      schemaVersion: 1,
      title: 'Test',
      tempo: 90,
      timeSignature: { numerator: 3, denominator: 4 },
      keySignature: { fifths: 2, mode: 'major' },
      tracks: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const { result } = renderHook(() => useNotationEditor());

    expect(result.current.tempo).toBe(90);
    expect(result.current.timeSignature).toEqual({ numerator: 3, denominator: 4 });
    expect(result.current.keySignature).toEqual({ fifths: 2, mode: 'major' });
  });

  it('uses default values when no composition exists', () => {
    const { result } = renderHook(() => useNotationEditor());

    expect(result.current.tempo).toBe(120);
    expect(result.current.timeSignature).toEqual({ numerator: 4, denominator: 4 });
    expect(result.current.keySignature).toEqual({ fifths: 0, mode: 'major' });
  });

  it('selection includes staveIndex and voiceIndex', () => {
    const { result } = renderHook(() => useNotationEditor());

    expect(result.current.selection).toHaveProperty('staveIndex');
    expect(result.current.selection).toHaveProperty('voiceIndex');
  });
});
