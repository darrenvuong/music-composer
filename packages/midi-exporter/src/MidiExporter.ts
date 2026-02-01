/**
 * MIDI Exporter - Converts Composition to MIDI binary format
 *
 * Uses @tonejs/midi for MIDI file generation.
 * MIDI Type 1 format: Track 0 = meta events, Track 1+ = notes
 */

import { Midi } from '@tonejs/midi';
import type {
  Composition,
  Pitch,
  Duration,
  Note,
  Chord,
  PedalEvent,
} from 'types';

// Default velocity when not specified
const DEFAULT_VELOCITY = 80;

/**
 * Convert pitch (step/octave/alter) to MIDI number.
 * C4 = 60, each semitone = 1, each octave = 12
 */
function pitchToMidi(pitch: Pitch): number {
  const stepMap: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };

  const semitone = stepMap[pitch.step];
  const octaveOffset = (pitch.octave + 1) * 12; // MIDI octave: C-1 = 0, C4 = 60
  const alteration = pitch.alter ?? 0;

  return octaveOffset + semitone + alteration;
}

/**
 * Convert duration fraction to beats.
 * Duration { numerator: 1, denominator: 4 } = 1 beat (quarter note)
 */
function durationToBeats(duration: Duration): number {
  // Quarter note = 1 beat, so multiply by 4/denominator
  return (duration.numerator / duration.denominator) * 4;
}

/**
 * Convert beats to seconds based on tempo.
 */
function beatsToSeconds(beats: number, tempo: number): number {
  // tempo = beats per minute, so seconds = beats / (tempo / 60)
  return beats / (tempo / 60);
}

/**
 * Map fifths value to key name for major keys.
 */
function fifthsToMajorKey(fifths: number): string {
  const keys: Record<string, string> = {
    '-7': 'Cb',
    '-6': 'Gb',
    '-5': 'Db',
    '-4': 'Ab',
    '-3': 'Eb',
    '-2': 'Bb',
    '-1': 'F',
    '0': 'C',
    '1': 'G',
    '2': 'D',
    '3': 'A',
    '4': 'E',
    '5': 'B',
    '6': 'F#',
    '7': 'C#',
  };
  return keys[String(fifths)] ?? 'C';
}

/**
 * Map fifths value to key name for minor keys.
 * Minor keys are relative to their parallel major.
 */
function fifthsToMinorKey(fifths: number): string {
  const keys: Record<string, string> = {
    '-7': 'Ab',
    '-6': 'Eb',
    '-5': 'Bb',
    '-4': 'F',
    '-3': 'C',
    '-2': 'G',
    '-1': 'D',
    '0': 'A',
    '1': 'E',
    '2': 'B',
    '3': 'F#',
    '4': 'C#',
    '5': 'G#',
    '6': 'D#',
    '7': 'A#',
  };
  return keys[String(fifths)] ?? 'A';
}

/**
 * Intermediate note structure for processing ties.
 */
interface NoteEvent {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  tieStart: boolean;
  tieEnd: boolean;
}

/**
 * Extract notes from measure elements, handling ties.
 * Returns array of note events with combined durations for tied notes.
 */
function extractNotes(
  tracks: Composition['tracks'],
  timeSignature: { numerator: number; denominator: number }
): NoteEvent[] {
  const noteEvents: NoteEvent[] = [];

  // Track active ties: midiNumber -> NoteEvent being extended
  const activeTies: Map<number, NoteEvent> = new Map();

  // Calculate beats per measure from time signature
  const beatsPerMeasure = (timeSignature.numerator / timeSignature.denominator) * 4;

  for (const track of tracks) {
    // Support both new staves structure and legacy parts structure
    const voiceSources = track.staves && track.staves.length > 0
      ? track.staves.flatMap(stave => stave.voices)
      : track.parts?.flatMap(part => part.voices) ?? [];

    for (const voice of voiceSources) {
        let measureStartBeat = 0;

        for (const measure of voice.measures) {
          let beatInMeasure = 0;

          for (const element of measure.elements) {
            const sequentialBeat = measureStartBeat + beatInMeasure;

            if (element.type === 'note') {
              const note = element as Note;
              // Use startBeat if available (from MIDI import), otherwise use sequential position
              const actualBeat = note.startBeat !== undefined ? note.startBeat : sequentialBeat;
              processNote(note, actualBeat, noteEvents, activeTies);
              beatInMeasure += durationToBeats(note.duration);
            } else if (element.type === 'chord') {
              const chord = element as Chord;
              // Use startBeat if available (from MIDI import), otherwise use sequential position
              const actualBeat = chord.startBeat !== undefined ? chord.startBeat : sequentialBeat;
              processChord(chord, actualBeat, noteEvents, activeTies);
              beatInMeasure += durationToBeats(chord.duration);
            } else if (element.type === 'rest') {
              beatInMeasure += durationToBeats(element.duration);
            } else if (element.type === 'tuplet') {
              // Process tuplet elements
              const tuplet = element;
              const tupletRatio = tuplet.ratio;
              const scaleFactor = tupletRatio.normal / tupletRatio.actual;

              for (const tupletElement of tuplet.elements) {
                const scaledDuration =
                  durationToBeats(tupletElement.duration) * scaleFactor;
                const tupletSequentialBeat = sequentialBeat + beatInMeasure;

                if (tupletElement.type === 'note') {
                  const note = tupletElement as Note;
                  const actualBeat = note.startBeat !== undefined ? note.startBeat : tupletSequentialBeat;
                  const scaledNote = {
                    ...note,
                    duration: {
                      numerator: note.duration.numerator * tupletRatio.normal,
                      denominator: note.duration.denominator * tupletRatio.actual,
                    },
                  };
                  processNote(scaledNote as Note, actualBeat, noteEvents, activeTies);
                } else if (tupletElement.type === 'chord') {
                  const chord = tupletElement as Chord;
                  const actualBeat = chord.startBeat !== undefined ? chord.startBeat : tupletSequentialBeat;
                  processChord(chord, actualBeat, noteEvents, activeTies);
                }
                beatInMeasure += scaledDuration;
              }
            }
          }

          measureStartBeat += beatsPerMeasure;
        }
      }
  }

  return noteEvents;
}

/**
 * Process a single note, handling ties.
 */
function processNote(
  note: Note,
  currentBeat: number,
  noteEvents: NoteEvent[],
  activeTies: Map<number, NoteEvent>
): void {
  const midi = pitchToMidi(note.pitch);
  const durationBeats = durationToBeats(note.duration);
  const velocity = note.velocity ?? DEFAULT_VELOCITY;

  if (note.tieEnd && activeTies.has(midi)) {
    // Extend the existing tied note
    const existingNote = activeTies.get(midi)!;
    existingNote.durationBeats += durationBeats;

    if (!note.tieStart) {
      // Tie ends here
      activeTies.delete(midi);
    }
  } else {
    // Create new note event
    const event: NoteEvent = {
      midi,
      startBeat: currentBeat,
      durationBeats,
      velocity,
      tieStart: !!note.tieStart,
      tieEnd: !!note.tieEnd,
    };

    noteEvents.push(event);

    if (note.tieStart) {
      activeTies.set(midi, event);
    }
  }
}

/**
 * Process a chord, handling ties for each note.
 */
function processChord(
  chord: Chord,
  currentBeat: number,
  noteEvents: NoteEvent[],
  activeTies: Map<number, NoteEvent>
): void {
  const durationBeats = durationToBeats(chord.duration);
  const velocity = chord.velocity ?? DEFAULT_VELOCITY;

  for (const chordNote of chord.notes) {
    const midi = pitchToMidi(chordNote.pitch);

    if (chord.tieEnd && activeTies.has(midi)) {
      const existingNote = activeTies.get(midi)!;
      existingNote.durationBeats += durationBeats;

      if (!chord.tieStart) {
        activeTies.delete(midi);
      }
    } else {
      const event: NoteEvent = {
        midi,
        startBeat: currentBeat,
        durationBeats,
        velocity,
        tieStart: !!chord.tieStart,
        tieEnd: !!chord.tieEnd,
      };

      noteEvents.push(event);

      if (chord.tieStart) {
        activeTies.set(midi, event);
      }
    }
  }
}

/**
 * Convert pedal CC number from pedal type.
 */
function pedalTypeToCC(pedalType: PedalEvent['pedalType']): number {
  switch (pedalType) {
    case 'sustain':
      return 64;
    case 'sostenuto':
      return 66;
    case 'soft':
      return 67;
    default:
      return 64;
  }
}

/**
 * Convert a Composition to MIDI binary data.
 *
 * @param composition - The composition to export
 * @returns ArrayBuffer containing valid MIDI data
 */
export function compositionToMidi(composition: Composition): ArrayBuffer {
  const midi = new Midi();
  const tempo = composition.tempo ?? 120;

  // Set tempo (at tick 0) - PPQ defaults to 480 which is standard
  midi.header.setTempo(tempo);

  // Set time signature
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [
      composition.timeSignature.numerator,
      composition.timeSignature.denominator,
    ],
    measures: 0,
  });

  // Set key signature
  const keyName =
    composition.keySignature.mode === 'major'
      ? fifthsToMajorKey(composition.keySignature.fifths)
      : fifthsToMinorKey(composition.keySignature.fifths);

  midi.header.keySignatures.push({
    ticks: 0,
    key: keyName,
    scale: composition.keySignature.mode,
  });

  // Track 0 is for meta events (already handled via header)
  // We need to add a dummy track for meta events in Type 1 MIDI
  const metaTrack = midi.addTrack();
  metaTrack.name = 'Meta';

  // Track 1+ for notes
  if (composition.tracks.length > 0) {
    const noteTrack = midi.addTrack();
    noteTrack.name = composition.tracks[0]?.name ?? 'Piano';

    // Extract and process all notes
    const noteEvents = extractNotes(composition.tracks, composition.timeSignature);

    // Add notes to track
    for (const event of noteEvents) {
      const startTime = beatsToSeconds(event.startBeat, tempo);
      const duration = beatsToSeconds(event.durationBeats, tempo);

      noteTrack.addNote({
        midi: event.midi,
        time: startTime,
        duration: duration,
        velocity: event.velocity / 127, // Convert 0-127 to 0-1
      });
    }

    // Add pedal events as CC changes
    if (composition.pedalEvents) {
      for (const pedal of composition.pedalEvents) {
        const cc = pedalTypeToCC(pedal.pedalType);
        const startTime = beatsToSeconds(pedal.startBeat, tempo);
        const endTime = beatsToSeconds(pedal.endBeat, tempo);

        // Add pedal down event (value 1.0 = CC 127)
        noteTrack.addCC({
          number: cc,
          value: 1, // @tonejs/midi uses 0-1 range, converts to MIDI 0-127
          time: startTime,
        });

        // Add pedal up event (value 0 = CC 0)
        noteTrack.addCC({
          number: cc,
          value: 0,
          time: endTime,
        });
      }
    }
  }

  return midi.toArray().buffer as ArrayBuffer;
}

/**
 * Convert a Composition to a MIDI Blob for downloading.
 *
 * @param composition - The composition to export
 * @returns Blob with audio/midi MIME type
 */
export function compositionToMidiBlob(composition: Composition): Blob {
  const buffer = compositionToMidi(composition);
  return new Blob([buffer], { type: 'audio/midi' });
}
