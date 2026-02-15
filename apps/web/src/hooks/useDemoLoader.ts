import { useCallback } from 'react';
import {
  createComposition,
  createMeasure,
  createNote,
  createRest,
  createChord,
  createTuplet,
} from 'music-engine';
import type { Measure, PedalEvent, TempoEvent, NoteElement } from 'types';
import { DEMO_SONG_REGISTRY } from '../utils/demos';
import type { DemoElement, DemoTuplet } from '../utils/demos';

// Helper to create a note element from DemoElement
function createNoteElement(element: DemoElement): NoteElement {
  if (element.pitches.length === 0) {
    // Rest - empty pitches array
    return createRest(element.duration, {
      dynamic: element.dynamic,
    });
  } else if (element.pitches.length === 1) {
    return createNote(element.pitches[0], element.duration, {
      velocity: element.velocity,
      dynamic: element.dynamic,
      articulations: element.articulations,
      startBeat: element.startBeat,
      tieStart: element.tieStart,
      tieEnd: element.tieEnd,
      graceNotes: element.graceNotes,
    });
  } else {
    return createChord(element.pitches.map(p => ({ pitch: p })), element.duration, {
      velocity: element.velocity,
      dynamic: element.dynamic,
      articulations: element.articulations,
      startBeat: element.startBeat,
    });
  }
}

// Calculate duration of an element (handling tuplets)
function getElementDuration(item: DemoElement | DemoTuplet): number {
  if ('isTuplet' in item && item.isTuplet) {
    // Tuplet duration = sum of written durations * (normal/actual)
    const tuplet = item as DemoTuplet;
    const writtenDuration = tuplet.elements.reduce(
      (sum, el) => sum + el.duration.numerator / el.duration.denominator, 0
    );
    return writtenDuration * (tuplet.ratio.normal / tuplet.ratio.actual);
  }
  return (item as DemoElement).duration.numerator / (item as DemoElement).duration.denominator;
}

/**
 * Hook for loading demo songs into the composition.
 * Handles the conversion from demo song format to the composition model.
 */
export function useDemoLoader(
  setComposition: (c: ReturnType<typeof createComposition>) => void,
  setSelectedTrack: (id: string | null) => void,
) {
  const loadDemoSong = useCallback(async (demoId: string) => {
    const entry = DEMO_SONG_REGISTRY.find(d => d.id === demoId);
    if (!entry) return;
    const song = await entry.loader();
    const newComposition = createComposition(song.title, {
      timeSignature: song.timeSignature,
      keySignature: song.keySignature,
    });

    // Group elements into measures based on time signature
    const beatsPerMeasure = song.timeSignature.numerator / song.timeSignature.denominator;
    const measures: Measure[] = [];
    let currentMeasure: Measure = createMeasure(1);
    let currentDuration = 0;

    song.elements.forEach((item) => {
      const elementDuration = getElementDuration(item);

      // Check if adding this element would exceed measure capacity
      if (currentDuration + elementDuration > beatsPerMeasure + 0.001) {
        measures.push(currentMeasure);
        currentMeasure = createMeasure(measures.length + 1);
        currentDuration = 0;
      }

      // Check if it's a tuplet or regular element
      if ('isTuplet' in item && item.isTuplet) {
        // Create tuplet with inner note elements
        const tuplet = item as DemoTuplet;
        const tupletNotes = tuplet.elements.map(el => createNoteElement(el));
        currentMeasure.elements.push(createTuplet(tupletNotes, tuplet.ratio));
      } else {
        // Regular note or chord
        const element = item as DemoElement;
        currentMeasure.elements.push(createNoteElement(element));
      }
      currentDuration += elementDuration;

      // If measure is full, start new one
      if (currentDuration >= beatsPerMeasure - 0.001) {
        measures.push(currentMeasure);
        currentMeasure = createMeasure(measures.length + 1);
        currentDuration = 0;
      }
    });

    // Add any remaining elements
    if (currentMeasure.elements.length > 0) {
      measures.push(currentMeasure);
    }

    // Populate the new staves structure
    newComposition.tracks[0].staves![0].voices[0].measures = measures;

    // Add pedal events if present
    if ('pedalEvents' in song && song.pedalEvents) {
      newComposition.pedalEvents = song.pedalEvents as PedalEvent[];
    }

    // Add tempo events if present
    if ('tempoEvents' in song && song.tempoEvents) {
      newComposition.tempoEvents = song.tempoEvents as TempoEvent[];
    }

    // Set tempo if specified
    if (song.tempo) {
      newComposition.tempo = song.tempo;
    }

    // Reset track selection before setting new composition to avoid stale references
    setSelectedTrack(null);
    setComposition(newComposition);
  }, [setComposition, setSelectedTrack]);

  return { loadDemoSong };
}
