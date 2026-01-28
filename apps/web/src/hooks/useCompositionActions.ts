import { useCallback } from 'react';
import {
  useCompositionStore,
  createNote,
  createRest,
  createChord,
  createMeasure,
} from 'music-engine';
import type { Pitch, Duration, Note, PedalEvent } from 'types';
import type { ScheduledNote } from 'audio-bridge';
import { getChordPitches, isMeasureFull, durationToSeconds } from '../utils/musicTheory';
import type { ChordType } from '../utils/musicTheory';

/**
 * Hook providing composition manipulation actions.
 */
export function useCompositionActions() {
  const composition = useCompositionStore((state) => state.composition);
  const addElement = useCompositionStore((state) => state.addElement);
  const addMeasure = useCompositionStore((state) => state.addMeasure);

  /**
   * Add a note, rest, or chord to the end of the composition.
   * Automatically creates a new measure if the current one is full.
   */
  const appendElement = useCallback((
    pitch: Pitch,
    duration: Duration,
    options: { isRest?: boolean; chordType?: ChordType } = {}
  ) => {
    if (!composition) return;

    const { isRest = false, chordType = 'none' } = options;

    const track = composition.tracks[0];
    const part = track?.parts[0];
    const voice = part?.voices[0];
    if (!track || !part || !voice) return;

    // Get or create the last measure
    let measure = voice.measures[voice.measures.length - 1];

    if (!measure || isMeasureFull(measure.elements, composition.timeSignature)) {
      const newMeasure = createMeasure(voice.measures.length + 1);
      addMeasure(track.id, part.id, voice.id, newMeasure);
      measure = newMeasure;
    }

    // Create the element
    let element;
    if (isRest) {
      element = createRest(duration);
    } else if (chordType !== 'none') {
      const chordPitches = getChordPitches(pitch, chordType);
      element = createChord(chordPitches.map(p => ({ pitch: p })), duration);
    } else {
      element = createNote(pitch, duration);
    }

    addElement(track.id, part.id, voice.id, measure.id, element);
  }, [composition, addElement, addMeasure]);

  /**
   * Build scheduled notes for playback from the composition.
   * If notes have startBeat (from MIDI), use that for timing.
   * Otherwise, fall back to sequential timing based on duration.
   */
  const getScheduledNotes = useCallback((): ScheduledNote[] => {
    if (!composition) return [];

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    const tempo = composition.tempo ?? 120;
    const scheduledNotes: ScheduledNote[] = [];
    let currentTime = 0;

    // Check if we have startBeat data (MIDI timing mode)
    const hasStartBeatData = measures.some(m =>
      m.elements.some(e => 'startBeat' in e && e.startBeat !== undefined)
    );

    for (const measure of measures) {
      for (const element of measure.elements) {
        // Calculate start time: use startBeat if available, else accumulated time
        const startTime = hasStartBeatData && 'startBeat' in element && element.startBeat !== undefined
          ? (element.startBeat * 60) / tempo  // Convert beats to seconds
          : currentTime;

        if (element.type === 'note') {
          const note = element as Note;
          scheduledNotes.push({
            pitch: note.pitch,
            duration: note.duration,
            startTime,
            id: note.id,
            velocity: note.velocity,
          });
        } else if (element.type === 'chord') {
          const chord = element as { type: 'chord'; id: string; notes: { pitch: Pitch }[]; duration: Duration; velocity?: number; startBeat?: number };
          for (const chordNote of chord.notes) {
            scheduledNotes.push({
              pitch: chordNote.pitch,
              duration: chord.duration,
              startTime,
              id: chord.id,
              velocity: chord.velocity,
            });
          }
        }

        // Only advance currentTime if not using startBeat mode
        if (!hasStartBeatData && (element.type === 'note' || element.type === 'rest' || element.type === 'chord')) {
          currentTime += durationToSeconds(element.duration, tempo);
        }
      }
    }

    return scheduledNotes;
  }, [composition]);

  /**
   * Get pedal events from the composition.
   */
  const getPedalEvents = useCallback((): PedalEvent[] => {
    return composition?.pedalEvents ?? [];
  }, [composition]);

  return {
    composition,
    appendElement,
    getScheduledNotes,
    getPedalEvents,
  };
}
