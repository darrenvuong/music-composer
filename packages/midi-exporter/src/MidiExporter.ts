/**
 * MIDI Exporter - Converts Composition to MIDI binary format
 *
 * Uses @tonejs/midi for MIDI file generation.
 * MIDI Type 1 format: Track 0 = meta events, Track 1+ = notes
 */

import { Midi } from '@tonejs/midi';
// Import directly from specific files to avoid pulling in react-native via barrel export
import { pitchToMidi } from 'music-engine/pitchUtils';
import { durationToBeats } from 'music-engine/duration';
import { applyVelocityCurve } from 'music-engine/velocityCurve';
import type {
  Composition,
  Note,
  Chord,
  PedalEvent,
  TempoEvent,
  TimeSignatureEvent,
  VolumeEvent,
  HairpinEvent,
} from 'types';

// Default velocity when not specified
// Canonical source: packages/audio-renderer/src/audioConfig.ts (keep in sync)
const DEFAULT_VELOCITY = 80;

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
 * Convert beats to seconds using a tempo map that accounts for tempo changes.
 *
 * Walks through tempo events in beat order, accumulating elapsed time
 * for each segment between tempo changes. Falls back to simple calculation
 * when no tempo events are present.
 *
 * @param beat - Target beat position
 * @param tempoEvents - Array of tempo change events from the composition
 * @param baseTempo - Base tempo in BPM (used before any tempo events)
 * @returns Time in seconds at the given beat position
 */
export function beatsToSecondsWithTempoMap(
  beat: number,
  tempoEvents: TempoEvent[],
  baseTempo: number
): number {
  if (tempoEvents.length === 0) {
    return beat / (baseTempo / 60);
  }

  // Build a sorted list of (beat, bpm) checkpoints from tempo events
  // Only 'immediate' events define absolute tempo changes at a point;
  // gradual events (rit/accel) are expanded into intermediate points elsewhere.
  const checkpoints: Array<{ beat: number; bpm: number }> = [];

  const sorted = [...tempoEvents]
    .filter(e => e.changeType === 'immediate' && e.tempo !== undefined)
    .sort((a, b) => a.beat - b.beat);

  for (const ev of sorted) {
    checkpoints.push({ beat: ev.beat, bpm: ev.tempo! });
  }

  // Walk segments
  let elapsed = 0;
  let currentBpm = baseTempo;
  let currentBeat = 0;

  for (const cp of checkpoints) {
    if (cp.beat >= beat) {
      break;
    }
    // Accumulate time for the segment before this checkpoint
    const segmentBeats = Math.min(cp.beat, beat) - currentBeat;
    elapsed += segmentBeats / (currentBpm / 60);
    currentBeat = cp.beat;
    currentBpm = cp.bpm;
  }

  // Remaining beats at current tempo
  const remaining = beat - currentBeat;
  elapsed += remaining / (currentBpm / 60);

  return elapsed;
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
  const tempoEvents = composition.tempoEvents ?? [];
  const PPQ = midi.header.ppq; // 480 by default

  // Helper: convert beat position to MIDI ticks (beats map directly to ticks)
  const beatToTicks = (beat: number) => Math.round(beat * PPQ);

  // Set tempo (at tick 0) - PPQ defaults to 480 which is standard
  midi.header.setTempo(tempo);

  // Process tempo events - use beatToTicks directly to avoid secondsToTicks
  // infinite loop (secondsToTicks reads the tempos array we're mutating)
  if (tempoEvents.length > 0) {
    for (const ev of tempoEvents) {
      switch (ev.changeType) {
        case 'immediate': {
          if (ev.tempo !== undefined) {
            midi.header.tempos.push({
              ticks: beatToTicks(ev.beat),
              bpm: ev.tempo,
            });
          }
          break;
        }
        case 'ritardando':
        case 'accelerando': {
          const steps = 10;
          const duration = ev.duration ?? 4;
          const startBpm = tempo;
          const endBpm = ev.tempo ?? (ev.changeType === 'ritardando' ? tempo * 0.7 : tempo * 1.3);

          for (let i = 0; i <= steps; i++) {
            const fraction = i / steps;
            const beatPos = ev.beat + duration * fraction;
            const bpm = startBpm + (endBpm - startBpm) * fraction;
            midi.header.tempos.push({
              ticks: beatToTicks(beatPos),
              bpm,
            });
          }
          break;
        }
        case 'fermata': {
          midi.header.tempos.push({
            ticks: beatToTicks(ev.beat),
            bpm: 20,
          });
          midi.header.tempos.push({
            ticks: beatToTicks(ev.beat + 1),
            bpm: ev.tempo ?? tempo,
          });
          break;
        }
      }
    }
  }

  // Set time signature
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [
      composition.timeSignature.numerator,
      composition.timeSignature.denominator,
    ],
    measures: 0,
  });

  // Process time signature change events
  if (composition.timeSignatureEvents) {
    for (const tsEvent of composition.timeSignatureEvents) {
      midi.header.timeSignatures.push({
        ticks: beatToTicks(tsEvent.beat),
        timeSignature: [tsEvent.numerator, tsEvent.denominator],
        measures: 0,
      });
    }
  }

  // Recompute derived timing data (sorts tempos, computes `time` property).
  // Must be called after all tempo/timeSignature pushes.
  midi.header.update();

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
  // Use ticks directly (not time in seconds) to avoid @tonejs/midi's
  // secondsToTicks path which can have issues with tempo map state.
  if (composition.tracks.length > 0) {
    const noteTrack = midi.addTrack();
    noteTrack.name = composition.tracks[0]?.name ?? 'Piano';

    // Extract and process all notes
    const noteEvents = extractNotes(composition.tracks, composition.timeSignature);

    // Add notes to track with velocity curve applied
    for (const event of noteEvents) {
      noteTrack.addNote({
        midi: event.midi,
        ticks: beatToTicks(event.startBeat),
        durationTicks: beatToTicks(event.durationBeats),
        // Velocity curve value kept in sync with packages/audio-renderer/src/audioConfig.ts DEFAULT_VELOCITY_CURVE
        velocity: applyVelocityCurve(event.velocity, 'square') / 127,
      });
    }

    // Add pedal events as CC changes
    if (composition.pedalEvents) {
      for (const pedal of composition.pedalEvents) {
        const cc = pedalTypeToCC(pedal.pedalType);

        // Add pedal down event (value 1.0 = CC 127)
        noteTrack.addCC({
          number: cc,
          value: 1,
          ticks: beatToTicks(pedal.startBeat),
        });

        // Add pedal up event (value 0 = CC 0)
        noteTrack.addCC({
          number: cc,
          value: 0,
          ticks: beatToTicks(pedal.endBeat),
        });
      }
    }

    // Add volume events as CC changes
    if (composition.volumeEvents) {
      for (const vol of composition.volumeEvents) {
        const cc = vol.volumeType === 'volume' ? 7 : 11; // CC7 = volume, CC11 = expression

        noteTrack.addCC({
          number: cc,
          value: vol.value, // Already 0-1 normalized
          ticks: beatToTicks(vol.beat),
        });
      }
    }

    // Add hairpin events as interpolated CC11 (expression) changes
    if (composition.hairpinEvents) {
      for (const hairpin of composition.hairpinEvents) {
        const steps = 15;
        const spanBeats = hairpin.endBeat - hairpin.startBeat;

        for (let i = 0; i <= steps; i++) {
          const fraction = i / steps;
          const beatPos = hairpin.startBeat + spanBeats * fraction;

          let value: number;
          if (hairpin.direction === 'crescendo') {
            // Ramp from ~0.3 to ~1.0
            value = 0.3 + 0.7 * fraction;
          } else {
            // diminuendo: ramp from ~1.0 to ~0.3
            value = 1.0 - 0.7 * fraction;
          }

          noteTrack.addCC({
            number: 11, // CC11 = expression
            value,
            ticks: beatToTicks(beatPos),
          });
        }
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
