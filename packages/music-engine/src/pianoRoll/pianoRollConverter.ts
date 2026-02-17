/**
 * Piano Roll <-> Composition conversion utilities.
 * Converts between absolute beat positions (piano roll) and measure-based structure (composition).
 */
import type { Note, Measure, Duration, Tuplet, NoteElement, Chord } from 'types';
import { pitchToMidi, midiToPitch, pitchToString } from '../pitchUtils';

/**
 * PianoRoll note format - uses absolute beat positions for DAW-style editing.
 */
export interface PianoRollNote {
  /** Unique identifier */
  id: string;
  /** MIDI note number (0-127) */
  midiNote: number;
  /** Absolute beat position from start (0, 0.25, 0.5, 1, etc.) */
  startBeat: number;
  /** Duration in beats (0.25 = 16th note, 1 = quarter note) */
  durationBeats: number;
  /** Velocity 1-127 */
  velocity: number;
}

/**
 * Get duration in beats for a NoteElement (note, rest, or chord).
 */
function getNoteElementDuration(element: NoteElement): number {
  return durationToBeats(element.duration);
}

/**
 * Get duration in beats for a Tuplet.
 * Tuplet effective duration = sum of written durations * (normal/actual)
 */
function getTupletDuration(tuplet: Tuplet): number {
  const writtenBeats = tuplet.elements.reduce(
    (sum, el) => sum + getNoteElementDuration(el),
    0
  );
  return writtenBeats * (tuplet.ratio.normal / tuplet.ratio.actual);
}

/**
 * Process a NoteElement and add to result array.
 */
function processNoteElement(
  element: NoteElement,
  startBeat: number,
  result: PianoRollNote[],
  durationMultiplier: number = 1
): void {
  const durationBeats = getNoteElementDuration(element) * durationMultiplier;

  if (element.type === 'note') {
    const note = element as Note;
    const midiNote = pitchToMidi(note.pitch);

    result.push({
      id: note.id,
      midiNote,
      startBeat,
      durationBeats,
      velocity: note.velocity ?? 80,
    });
  } else if (element.type === 'chord') {
    const chord = element as Chord;
    // Handle chords - each note in chord gets its own PianoRollNote
    chord.notes.forEach((chordNote, noteIndex) => {
      const midiNote = pitchToMidi(chordNote.pitch);
      result.push({
        id: `${chord.id}-${noteIndex}-${pitchToString(chordNote.pitch)}`,
        midiNote,
        startBeat,
        durationBeats,
        velocity: chord.velocity ?? 80,
      });
    });
  }
  // Skip rests - they don't appear in piano roll
}

/**
 * Convert composition measures to piano roll notes.
 * Flattens measure/element structure to absolute beat positions.
 *
 * @param measures - Array of measures from composition
 * @param beatsPerMeasure - Beats per measure (e.g., 4 for 4/4 time)
 * @returns Array of PianoRollNote with absolute positions
 */
export function compositionNotesToPianoRoll(
  measures: Measure[],
  beatsPerMeasure: number
): PianoRollNote[] {
  const result: PianoRollNote[] = [];

  for (let measureIndex = 0; measureIndex < measures.length; measureIndex++) {
    const measure = measures[measureIndex];
    const measureStartBeat = measureIndex * beatsPerMeasure;
    let beatInMeasure = 0;

    for (const element of measure.elements) {
      if (element.type === 'tuplet') {
        const tuplet = element as Tuplet;
        const tupletDuration = getTupletDuration(tuplet);
        const durationMultiplier = tuplet.ratio.normal / tuplet.ratio.actual;
        let tupletBeat = 0;

        for (const tupletElement of tuplet.elements) {
          processNoteElement(
            tupletElement,
            measureStartBeat + beatInMeasure + tupletBeat,
            result,
            durationMultiplier
          );
          tupletBeat += getNoteElementDuration(tupletElement) * durationMultiplier;
        }

        beatInMeasure += tupletDuration;
      } else {
        // Note, Rest, or Chord
        processNoteElement(element, measureStartBeat + beatInMeasure, result);
        beatInMeasure += getNoteElementDuration(element);
      }
    }
  }

  return result;
}

/**
 * Convert piano roll notes back to composition measures.
 * Reconstructs measure/element structure from absolute positions.
 * Notes at the same beat with the same duration are grouped into Chord elements.
 *
 * @param pianoRollNotes - Array of PianoRollNote
 * @param beatsPerMeasure - Beats per measure (e.g., 4 for 4/4 time)
 * @param totalMeasures - Total number of measures to generate
 * @returns Array of Measure with notes placed (simultaneous notes grouped as chords)
 */
export function pianoRollToCompositionNotes(
  pianoRollNotes: PianoRollNote[],
  beatsPerMeasure: number,
  totalMeasures: number
): Measure[] {
  // Create empty measures
  const measures: Measure[] = [];
  for (let i = 0; i < totalMeasures; i++) {
    measures.push({
      id: `measure-${i}`,
      number: i + 1,
      elements: [],
    });
  }

  // Sort notes by start time, then by pitch (low to high)
  const sortedNotes = [...pianoRollNotes].sort(
    (a, b) => a.startBeat - b.startBeat || a.midiNote - b.midiNote
  );

  // Group notes by start beat and duration
  const groups: Map<string, PianoRollNote[]> = new Map();
  for (const prNote of sortedNotes) {
    const key = `${prNote.startBeat}:${prNote.durationBeats}`;
    let group = groups.get(key);
    if (!group) {
      group = [];
      groups.set(key, group);
    }
    group.push(prNote);
  }

  // Place notes/chords into measures
  for (const group of groups.values()) {
    const first = group[0];
    const measureIndex = Math.floor(first.startBeat / beatsPerMeasure);
    if (measureIndex < 0 || measureIndex >= measures.length) continue;

    if (group.length === 1) {
      measures[measureIndex].elements.push(pianoRollNoteToNote(first));
    } else {
      const duration = beatsToDuration(first.durationBeats);
      const chord: Chord = {
        id: `chord-${first.id}`,
        type: 'chord',
        duration,
        velocity: first.velocity,
        notes: group.map(prNote => ({ pitch: midiToPitch(prNote.midiNote) })),
      };
      measures[measureIndex].elements.push(chord);
    }
  }

  // Sort elements within each measure by their original beat position
  for (const measure of measures) {
    measure.elements.sort((a, b) => {
      const aBeat = getElementStartBeat(a, sortedNotes);
      const bBeat = getElementStartBeat(b, sortedNotes);
      return aBeat - bBeat;
    });
  }

  return measures;
}

/**
 * Get the start beat for a measure element by looking up its source PianoRollNote.
 */
function getElementStartBeat(element: { type: string; id: string }, sortedNotes: PianoRollNote[]): number {
  if (element.type === 'note') {
    const found = sortedNotes.find(n => n.id === element.id);
    return found?.startBeat ?? 0;
  }
  if (element.type === 'chord') {
    // Chord ID is `chord-{firstNoteId}`
    const firstNoteId = element.id.replace(/^chord-/, '');
    const found = sortedNotes.find(n => n.id === firstNoteId);
    return found?.startBeat ?? 0;
  }
  return 0;
}

/**
 * Convert a single PianoRoll note to a Composition Note.
 */
export function pianoRollNoteToNote(prNote: PianoRollNote): Note {
  const pitch = midiToPitch(prNote.midiNote);
  const duration = beatsToDuration(prNote.durationBeats);

  return {
    id: prNote.id,
    type: 'note',
    pitch,
    duration,
    velocity: prNote.velocity,
  };
}

/**
 * Convert Duration to beats.
 * Quarter note = 1 beat, half note = 2 beats, etc.
 */
function durationToBeats(duration: Duration): number {
  // duration.numerator / duration.denominator gives fraction of whole note
  // Multiply by 4 to get beats (quarter note = 1 beat)
  return (duration.numerator / duration.denominator) * 4;
}

/**
 * Convert beat duration to Duration object.
 * Finds the closest standard duration.
 */
function beatsToDuration(beats: number): Duration {
  // Common durations in beats
  // 4 beats = whole note (1/1)
  // 2 beats = half note (1/2)
  // 1 beat = quarter note (1/4)
  // 0.5 beats = eighth note (1/8)
  // 0.25 beats = sixteenth note (1/16)
  // 0.125 beats = thirty-second note (1/32)

  if (beats >= 4) return { numerator: 1, denominator: 1 }; // whole
  if (beats >= 3) return { numerator: 3, denominator: 4 }; // dotted half
  if (beats >= 2) return { numerator: 1, denominator: 2 }; // half
  if (beats >= 1.5) return { numerator: 3, denominator: 8 }; // dotted quarter
  if (beats >= 1) return { numerator: 1, denominator: 4 }; // quarter
  if (beats >= 0.75) return { numerator: 3, denominator: 16 }; // dotted eighth
  if (beats >= 0.5) return { numerator: 1, denominator: 8 }; // eighth
  if (beats >= 0.25) return { numerator: 1, denominator: 16 }; // sixteenth
  return { numerator: 1, denominator: 32 }; // thirty-second
}

/**
 * Get note name from MIDI number for display purposes.
 * Uses sharp notation for black keys.
 */
export function midiToNoteName(midiNote: number): string {
  const pitch = midiToPitch(midiNote);
  return pitchToString(pitch);
}
