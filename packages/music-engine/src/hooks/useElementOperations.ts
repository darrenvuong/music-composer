/**
 * Hook providing element CRUD operations for the composition.
 * Handles append, update, and delete with stave/part fallback support.
 */
import { useCallback } from 'react';
import { useCompositionStore, useEditorStore } from '../store';
import { createNote, createRest, createChord, createMeasure } from '../factories';
import { getChordPitches, isMeasureFull } from '../musicTheory';
import { getEditingTarget, getVoiceFromTrack } from '../compositionUtils';
import type { ChordType } from '../musicTheory';
import type {
  Pitch,
  Duration,
  NoteElement,
  MeasureElement,
  Tuplet,
} from 'types';

export function useElementOperations() {
  const composition = useCompositionStore((state) => state.composition);
  const addElement = useCompositionStore((state) => state.addElement);
  const updateElement = useCompositionStore((state) => state.updateElement);
  const removeElement = useCompositionStore((state) => state.removeElement);
  const addMeasure = useCompositionStore((state) => state.addMeasure);

  /**
   * Add a note, rest, or chord to the end of the composition.
   * Automatically creates a new measure if the current one is full.
   * Uses the selected track from editorStore, defaulting to first track if none selected.
   */
  const appendElement = useCallback(
    (
      pitch: Pitch,
      duration: Duration,
      options: { isRest?: boolean; chordType?: ChordType; targetMeasureIndex?: number } = {}
    ) => {
      if (!composition) return;

      const { isRest = false, chordType = 'none', targetMeasureIndex } = options;

      // Read track/stave/voice indices directly from the store to get the
      // latest values, avoiding stale closures when stave selection and note
      // addition happen in the same click event (ScoreView calls onTrackSelect
      // then onStaffClick synchronously before React re-renders).
      const { selectedTrackId: currentTrackId, selectedStaveIndex, selectedVoiceIndex } = useEditorStore.getState();

      // Get editing target based on selected track
      const target = getEditingTarget(
        composition,
        currentTrackId,
        selectedStaveIndex,
        selectedVoiceIndex
      );
      if (!target) return;

      const { track, partId, voiceId } = target;

      const voice = getVoiceFromTrack(track, partId, voiceId);
      if (!voice) return;

      // When a target measure is specified (click-to-measure), fill all preceding
      // measures with whole rests so the user doesn't have to add them manually.
      // The target measure itself is left without trailing rests so the user can
      // add more notes naturally.
      let targetMeasure: typeof voice.measures[0] | undefined;
      if (targetMeasureIndex !== undefined) {
        const wholeRestDuration: Duration = { numerator: 1, denominator: 1 };
        const initialLength = voice.measures.length;

        for (let i = 0; i < targetMeasureIndex; i++) {
          if (i < initialLength) {
            const existing = voice.measures[i];
            if (existing.elements.length === 0) {
              addElement(track.id, partId, voiceId, existing.id, createRest(wholeRestDuration));
            }
          } else {
            const newMeasure = createMeasure(i + 1, [createRest(wholeRestDuration)]);
            addMeasure(track.id, partId, voiceId, newMeasure);
          }
        }

        if (targetMeasureIndex < initialLength) {
          targetMeasure = voice.measures[targetMeasureIndex];
        } else {
          targetMeasure = createMeasure(targetMeasureIndex + 1);
          addMeasure(track.id, partId, voiceId, targetMeasure);
        }
      }

      // Use target measure if specified, otherwise append to last measure
      let measure = targetMeasure ?? voice.measures[voice.measures.length - 1];

      if (!measure || isMeasureFull(measure.elements, composition.timeSignature)) {
        const newMeasure = createMeasure(voice.measures.length + 1);
        addMeasure(track.id, partId, voiceId, newMeasure);
        measure = newMeasure;
      }

      // Create the element
      let element;
      if (isRest) {
        element = createRest(duration);
      } else if (chordType !== 'none') {
        const chordPitches = getChordPitches(pitch, chordType);
        element = createChord(
          chordPitches.map((p) => ({ pitch: p })),
          duration
        );
      } else {
        element = createNote(pitch, duration);
      }

      addElement(track.id, partId, voiceId, measure.id, element);
    },
    [composition, addElement, addMeasure]
  );

  /**
   * Update an element by its ID.
   * Searches through all measures in the selected track to find the element and applies the updater.
   */
  const updateElementById = useCallback(
    (elementId: string, updater: (element: MeasureElement) => MeasureElement) => {
      if (!composition) return;

      const { selectedTrackId: currentTrackId, selectedStaveIndex, selectedVoiceIndex } = useEditorStore.getState();

      const target = getEditingTarget(
        composition,
        currentTrackId,
        selectedStaveIndex,
        selectedVoiceIndex
      );
      if (!target) return;

      const { track, partId, voiceId } = target;

      const voice = getVoiceFromTrack(track, partId, voiceId);
      if (!voice) return;

      // Find the measure containing this element
      for (const measure of voice.measures) {
        const elementIndex = measure.elements.findIndex((el) => el.id === elementId);
        if (elementIndex !== -1) {
          updateElement(track.id, partId, voiceId, measure.id, elementId, updater);
          return;
        }
        // Also check inside tuplets
        for (const el of measure.elements) {
          if (el.type === 'tuplet') {
            const tuplet = el as Tuplet;
            const tupletElementIndex = tuplet.elements.findIndex((te) => te.id === elementId);
            if (tupletElementIndex !== -1) {
              // Update the tuplet by updating the inner element
              updateElement(
                track.id,
                partId,
                voiceId,
                measure.id,
                el.id,
                (tupletEl): MeasureElement => {
                  const t = tupletEl as Tuplet;
                  return {
                    ...t,
                    elements: t.elements.map((te) =>
                      te.id === elementId ? (updater(te) as NoteElement) : te
                    ),
                  } as Tuplet;
                }
              );
              return;
            }
          }
        }
      }
    },
    [composition, updateElement]
  );

  /**
   * Delete an element by its ID.
   * Searches through all measures in the selected track to find and remove the element.
   */
  const deleteElementById = useCallback(
    (elementId: string) => {
      if (!composition) return;

      const { selectedTrackId: currentTrackId, selectedStaveIndex, selectedVoiceIndex } = useEditorStore.getState();

      const target = getEditingTarget(
        composition,
        currentTrackId,
        selectedStaveIndex,
        selectedVoiceIndex
      );
      if (!target) return;

      const { track, partId, voiceId } = target;

      const voice = getVoiceFromTrack(track, partId, voiceId);
      if (!voice) return;

      for (const measure of voice.measures) {
        const found = measure.elements.some((el) => el.id === elementId);
        if (found) {
          removeElement(track.id, partId, voiceId, measure.id, elementId);
          return;
        }
        // Also check inside tuplets
        for (const el of measure.elements) {
          if (el.type === 'tuplet') {
            const tuplet = el as Tuplet;
            if (tuplet.elements.some((te) => te.id === elementId)) {
              // Remove the note from the tuplet by updating it
              updateElement(
                track.id,
                partId,
                voiceId,
                measure.id,
                el.id,
                (tupletEl): MeasureElement => {
                  const t = tupletEl as Tuplet;
                  return {
                    ...t,
                    elements: t.elements.filter((te) => te.id !== elementId),
                  } as Tuplet;
                }
              );
              return;
            }
          }
        }
      }
    },
    [composition, removeElement, updateElement]
  );

  return { appendElement, updateElementById, deleteElementById };
}
