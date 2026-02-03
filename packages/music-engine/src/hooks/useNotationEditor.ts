/**
 * Facade hook for notation editor state and actions.
 * Reduces 30+ individual selectors to a single hook with structured interface.
 *
 * Purpose: NotationEditor.tsx currently imports 16+ individual store selectors
 * and passes 25+ props to EditingPanel. This facade hook consolidates this into
 * a single import with a clean interface, improving maintainability and reducing
 * prop drilling.
 */
import { useCallback } from 'react';
import { useCompositionStore, useEditorStore } from '../store';
import type { Duration } from 'types';
import type { ChordType } from '../constants';

export interface NotationEditorState {
  // Composition
  composition: ReturnType<typeof useCompositionStore.getState>['composition'];
  tempo: number;
  timeSignature: { numerator: number; denominator: number };
  keySignature: { fifths: number; mode: 'major' | 'minor' };

  // Input state (grouped)
  inputState: {
    selectedDuration: Duration;
    isRestMode: boolean;
    isDotted: boolean;
    chordType: ChordType;
  };

  // Selection state (grouped)
  selection: {
    elementId: string | null;
    trackId: string | null;
    staveIndex: number;
    voiceIndex: number;
  };

  // Actions (grouped)
  actions: {
    setDuration: (duration: Duration) => void;
    setRestMode: (value: boolean) => void;
    toggleRestMode: () => void;
    setDotted: (value: boolean) => void;
    toggleDotted: () => void;
    setChordType: (type: ChordType) => void;
    setSelectedElement: (id: string | null) => void;
    updateTempo: (tempo: number) => void;
    updateTimeSignature: (ts: { numerator: number; denominator: number }) => void;
    updateKeySignature: (ks: { fifths: number; mode: 'major' | 'minor' }) => void;
  };
}

export function useNotationEditor(): NotationEditorState {
  // Composition state
  const composition = useCompositionStore((state) => state.composition);
  const updateTempo = useCompositionStore((state) => state.updateTempo);
  const updateTimeSignature = useCompositionStore((state) => state.updateTimeSignature);
  const updateKeySignature = useCompositionStore((state) => state.updateKeySignature);

  // Editor state
  const selectedDuration = useEditorStore((state) => state.selectedDuration);
  const setSelectedDuration = useEditorStore((state) => state.setSelectedDuration);
  const isRestMode = useEditorStore((state) => state.isRestMode);
  const setIsRestMode = useEditorStore((state) => state.setIsRestMode);
  const isDotted = useEditorStore((state) => state.isDotted);
  const setIsDotted = useEditorStore((state) => state.setIsDotted);
  const chordType = useEditorStore((state) => state.chordType);
  const setChordType = useEditorStore((state) => state.setChordType);
  const selectedElementId = useEditorStore((state) => state.selectedElementId);
  const setSelectedElementId = useEditorStore((state) => state.setSelectedElementId);
  const selectedTrackId = useEditorStore((state) => state.selectedTrackId);
  const selectedStaveIndex = useEditorStore((state) => state.selectedStaveIndex);
  const selectedVoiceIndex = useEditorStore((state) => state.selectedVoiceIndex);

  // Create stable action callbacks
  const toggleRestMode = useCallback(() => {
    setIsRestMode(!isRestMode);
  }, [isRestMode, setIsRestMode]);

  const toggleDotted = useCallback(() => {
    setIsDotted(!isDotted);
  }, [isDotted, setIsDotted]);

  return {
    // Composition
    composition,
    tempo: composition?.tempo ?? 120,
    timeSignature: composition?.timeSignature ?? { numerator: 4, denominator: 4 },
    keySignature: composition?.keySignature ?? { fifths: 0, mode: 'major' },

    // Input state (grouped)
    inputState: {
      selectedDuration,
      isRestMode,
      isDotted,
      chordType,
    },

    // Selection state (grouped)
    selection: {
      elementId: selectedElementId,
      trackId: selectedTrackId,
      staveIndex: selectedStaveIndex,
      voiceIndex: selectedVoiceIndex,
    },

    // Actions (grouped)
    actions: {
      setDuration: setSelectedDuration,
      setRestMode: setIsRestMode,
      toggleRestMode,
      setDotted: setIsDotted,
      toggleDotted,
      setChordType,
      setSelectedElement: setSelectedElementId,
      updateTempo,
      updateTimeSignature,
      updateKeySignature,
    },
  };
}
