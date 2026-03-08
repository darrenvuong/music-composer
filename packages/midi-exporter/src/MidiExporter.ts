/**
 * MIDI Exporter - Converts Composition to MIDI binary format
 *
 * Uses @tonejs/midi for MIDI file generation.
 * MIDI Type 1 format: Track 0 = meta events, Track 1+ = notes
 *
 * Two export modes:
 * - compositionToMidi: merges all tracks into one MIDI track (client-side export)
 * - compositionToMultiTrackMidi: one MIDI track per composition track (backend rendering)
 */

import { Midi } from '@tonejs/midi';
// Import directly from specific files to avoid pulling in react-native via barrel export
import { pitchToMidi } from 'music-engine/pitchUtils';
import { durationToBeats } from 'music-engine/duration';
import { fifthsToMajorKey, fifthsToMinorKey } from 'music-engine/musicTheory';
import type {
  Composition,
  Note,
  Chord,
  PedalEvent,
  TempoEvent,
  VolumeEvent,
  HairpinEvent,
} from 'types';

const DEFAULT_VELOCITY = 80;

/**
 * General MIDI program number mapping for all 128 GM instruments.
 * Maps frontend instrument IDs to 0-indexed GM program numbers.
 *
 * Used by compositionToMultiTrackMidi for:
 * (a) correct MIDI metadata if the file is opened in a DAW
 * (b) cross-reference with backend instrument mapping (Plan 12-02)
 *
 * Special case: 'drum-kit' uses channel 9, program 0 (GM standard).
 */
export const INSTRUMENT_GM_PROGRAM: Record<string, number> = {
  // Piano (GM 0-7)
  'piano': 0,
  'bright-piano': 1,
  'electric-grand-piano': 2,
  'honky-tonk-piano': 3,
  'electric-piano-1': 4,
  'electric-piano-2': 5,
  'harpsichord': 6,
  'clavinet': 7,
  // Chromatic Percussion (GM 8-15)
  'celesta': 8,
  'glockenspiel': 9,
  'music-box': 10,
  'vibraphone': 11,
  'marimba': 12,
  'xylophone': 13,
  'tubular-bells': 14,
  'dulcimer': 15,
  // Organ (GM 16-23)
  'drawbar-organ': 16,
  'percussive-organ': 17,
  'rock-organ': 18,
  'pipe-organ': 19,
  'reed-organ': 20,
  'accordion': 21,
  'harmonica': 22,
  'tango-accordion': 23,
  // Guitar (GM 24-31)
  'acoustic-guitar-nylon': 24,
  'acoustic-guitar-steel': 25,
  'electric-guitar-jazz': 26,
  'electric-guitar-clean': 27,
  'electric-guitar-muted': 28,
  'overdriven-guitar': 29,
  'distortion-guitar': 30,
  'guitar-harmonics': 31,
  // Bass (GM 32-39)
  'acoustic-bass': 32,
  'electric-bass': 33,
  'electric-bass-pick': 34,
  'fretless-bass': 35,
  'slap-bass-1': 36,
  'slap-bass-2': 37,
  'synth-bass-1': 38,
  'synth-bass-2': 39,
  // Strings (GM 40-47)
  'violin': 40,
  'viola': 41,
  'cello': 42,
  'contrabass': 43,
  'tremolo-strings': 44,
  'pizzicato-strings': 45,
  'harp': 46,
  'timpani': 47,
  // Ensemble (GM 48-55)
  'string-ensemble-1': 48,
  'string-ensemble-2': 49,
  'synth-strings-1': 50,
  'synth-strings-2': 51,
  'choir-aahs': 52,
  'voice-oohs': 53,
  'synth-choir': 54,
  'orchestra-hit': 55,
  // Brass (GM 56-63)
  'trumpet': 56,
  'trombone': 57,
  'tuba': 58,
  'muted-trumpet': 59,
  'french-horn': 60,
  'brass-section': 61,
  'synth-brass-1': 62,
  'synth-brass-2': 63,
  // Reed (GM 64-71)
  'soprano-sax': 64,
  'alto-saxophone': 65,
  'tenor-saxophone': 66,
  'baritone-sax': 67,
  'oboe': 68,
  'english-horn': 69,
  'bassoon': 70,
  'clarinet': 71,
  // Pipe (GM 72-79)
  'piccolo': 72,
  'flute': 73,
  'recorder': 74,
  'pan-flute': 75,
  'blown-bottle': 76,
  'shakuhachi': 77,
  'whistle': 78,
  'ocarina': 79,
  // Synth Lead (GM 80-87)
  'lead-square': 80,
  'lead-sawtooth': 81,
  'lead-calliope': 82,
  'lead-chiff': 83,
  'lead-charang': 84,
  'lead-voice': 85,
  'lead-fifths': 86,
  'lead-bass-lead': 87,
  // Synth Pad (GM 88-95)
  'pad-new-age': 88,
  'pad-warm': 89,
  'pad-polysynth': 90,
  'pad-choir': 91,
  'pad-bowed': 92,
  'pad-metallic': 93,
  'pad-halo': 94,
  'pad-sweep': 95,
  // Synth Effects (GM 96-103)
  'fx-rain': 96,
  'fx-soundtrack': 97,
  'fx-crystal': 98,
  'fx-atmosphere': 99,
  'fx-brightness': 100,
  'fx-goblins': 101,
  'fx-echoes': 102,
  'fx-sci-fi': 103,
  // Ethnic (GM 104-111)
  'sitar': 104,
  'banjo': 105,
  'shamisen': 106,
  'koto': 107,
  'kalimba': 108,
  'bagpipe': 109,
  'fiddle': 110,
  'shanai': 111,
  // Percussive (GM 112-119)
  'tinkle-bell': 112,
  'agogo': 113,
  'steel-drums': 114,
  'woodblock': 115,
  'taiko-drum': 116,
  'melodic-tom': 117,
  'synth-drum': 118,
  'reverse-cymbal': 119,
  // Sound Effects (GM 120-127)
  'guitar-fret-noise': 120,
  'breath-noise': 121,
  'seashore': 122,
  'bird-tweet': 123,
  'telephone-ring': 124,
  'helicopter': 125,
  'applause': 126,
  'gunshot': 127,
};

/**
 * Look up the GM program number for an instrument ID.
 * Returns 0 (acoustic grand piano) for unknown instruments with a console warning.
 */
function getGMProgram(instrumentId: string): number {
  const program = INSTRUMENT_GM_PROGRAM[instrumentId];
  if (program === undefined) {
    console.warn(`[MidiExporter] Unknown instrument ID "${instrumentId}", defaulting to GM program 0 (piano)`);
    return 0;
  }
  return program;
}

/**
 * Assign a MIDI channel for a track, respecting the GM drum channel convention.
 *
 * Channel 9 is reserved for drum-kit tracks (GM standard).
 * Non-drum tracks get channels 0-8, then 10-15 (skipping 9).
 * If more than 15 non-drum tracks exist, channels wrap modulo 15 with a warning.
 */
function assignMidiChannel(_trackIndex: number, isDrum: boolean, nonDrumIndex: number, totalNonDrumTracks: number): number {
  if (isDrum) return 9;

  if (totalNonDrumTracks > 15) {
    console.warn(
      `[MidiExporter] Composition has ${totalNonDrumTracks} non-drum tracks but MIDI only supports 15 non-drum channels. Channels will wrap.`
    );
  }

  // Map non-drum index to channel: 0-8 -> 0-8, 9+ -> 10+
  const slot = nonDrumIndex % 15;
  return slot >= 9 ? slot + 1 : slot;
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
 * Extract notes from a single track's measure elements, handling ties.
 * Returns array of note events with combined durations for tied notes.
 *
 * This is the per-track extraction used by both single-track and multi-track export.
 */
function extractNotesForTrack(
  track: Composition['tracks'][0],
  timeSignature: { numerator: number; denominator: number }
): NoteEvent[] {
  const noteEvents: NoteEvent[] = [];

  // Track active ties: midiNumber -> NoteEvent being extended
  const activeTies: Map<number, NoteEvent> = new Map();

  // Calculate beats per measure from time signature
  const beatsPerMeasure = (timeSignature.numerator / timeSignature.denominator) * 4;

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

  return noteEvents;
}

/**
 * Extract notes from all tracks' measure elements, handling ties.
 * Returns merged array of note events with combined durations for tied notes.
 *
 * Delegates to extractNotesForTrack for each track (DRY).
 */
function extractNotes(
  tracks: Composition['tracks'],
  timeSignature: { numerator: number; denominator: number }
): NoteEvent[] {
  const allNoteEvents: NoteEvent[] = [];

  for (const track of tracks) {
    const trackEvents = extractNotesForTrack(track, timeSignature);
    allNoteEvents.push(...trackEvents);
  }

  return allNoteEvents;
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
 * Merges all tracks into a single MIDI note track (for client-side export).
 * Use compositionToMultiTrackMidi for per-track MIDI output (backend rendering).
 *
 * @param composition - The composition to export
 * @returns ArrayBuffer containing valid MIDI data
 */
export function compositionToMidi(composition: Composition): ArrayBuffer {
  const midi = new Midi();
  const { beatToTicks } = setupMidiHeader(midi, composition);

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

    // Extract and process all notes (merged across all tracks)
    const noteEvents = extractNotes(composition.tracks, composition.timeSignature);

    // Add notes to track with raw velocity (no curve — MIDI should preserve
    // musical intent; playback engines apply their own velocity response)
    for (const event of noteEvents) {
      noteTrack.addNote({
        midi: event.midi,
        ticks: beatToTicks(event.startBeat),
        durationTicks: beatToTicks(event.durationBeats),
        velocity: event.velocity / 127,
      });
    }

    // Add expression events — merge all per-track + global events for single-track export
    const mergedPedalEvents = mergeTrackAndGlobalEvents(
      composition.tracks.map(t => t.pedalEvents),
      composition.pedalEvents
    );
    const mergedVolumeEvents = mergeTrackAndGlobalEvents(
      composition.tracks.map(t => t.volumeEvents),
      composition.volumeEvents
    );
    addExpressionEvents(noteTrack, mergedPedalEvents, mergedVolumeEvents, composition.hairpinEvents, beatToTicks);
  }

  return midi.toArray().buffer as ArrayBuffer;
}

/**
 * Merge per-track events with global fallback events.
 * Returns the union of all per-track events if any exist, otherwise global.
 */
function mergeTrackAndGlobalEvents<T>(
  trackEventArrays: (T[] | undefined)[],
  globalEvents: T[] | undefined
): T[] | undefined {
  const perTrack: T[] = [];
  for (const events of trackEventArrays) {
    if (events) perTrack.push(...events);
  }
  if (perTrack.length > 0) return perTrack;
  return globalEvents;
}

/**
 * Set up shared MIDI header (tempo, time signatures, key signature).
 * Used by both compositionToMidi and compositionToMultiTrackMidi.
 */
function setupMidiHeader(
  midi: InstanceType<typeof Midi>,
  composition: Composition
): { beatToTicks: (beat: number) => number } {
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

  return { beatToTicks };
}

/**
 * Add expression events (pedal, volume, hairpin) to a MIDI track.
 * Used by both compositionToMidi and compositionToMultiTrackMidi.
 *
 * @param stripCC - Optional set of CC numbers to omit from the MIDI output.
 *   Used by the backend pipeline to strip CC7/CC11/CC67 so sfizz doesn't apply
 *   them as linear gain — the backend applies them as post-render envelopes instead.
 */
function addExpressionEvents(
  noteTrack: ReturnType<InstanceType<typeof Midi>['addTrack']>,
  pedalEvents: PedalEvent[] | undefined,
  volumeEvents: VolumeEvent[] | undefined,
  hairpinEvents: HairpinEvent[] | undefined,
  beatToTicks: (beat: number) => number,
  stripCC?: Set<number>
): void {
  // Add pedal events as CC changes
  if (pedalEvents) {
    for (const pedal of pedalEvents) {
      const cc = pedalTypeToCC(pedal.pedalType);

      // Skip if this CC number is in the strip set
      if (stripCC?.has(cc)) continue;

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
  if (volumeEvents) {
    for (const vol of volumeEvents) {
      const cc = vol.volumeType === 'volume' ? 7 : 11; // CC7 = volume, CC11 = expression

      // Skip if this CC number is in the strip set
      if (stripCC?.has(cc)) continue;

      noteTrack.addCC({
        number: cc,
        value: vol.value, // Already 0-1 normalized
        ticks: beatToTicks(vol.beat),
      });
    }
  }

  // Add hairpin events as interpolated CC11 (expression) changes
  if (hairpinEvents && !stripCC?.has(11)) {
    for (const hairpin of hairpinEvents) {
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

/**
 * Convert a Composition to multi-track MIDI binary data for backend rendering.
 *
 * Each composition track becomes a separate MIDI track with:
 * - Correct GM program number for the instrument
 * - Unique MIDI channel assignment (channel 9 reserved for drums)
 * - Track name from composition
 *
 * Track 0 is the meta track (tempo, time signature, key signature).
 * Tracks 1..N are note tracks, one per composition track.
 *
 * Global expression events (pedal, volume, hairpin) are applied to the first
 * note track only, matching the current single-track behavior.
 *
 * @param composition - The composition to export
 * @returns ArrayBuffer containing valid multi-track MIDI data
 */
export function compositionToMultiTrackMidi(composition: Composition): ArrayBuffer {
  const midi = new Midi();
  const { beatToTicks } = setupMidiHeader(midi, composition);

  // Track 0: meta track
  const metaTrack = midi.addTrack();
  metaTrack.name = 'Meta';

  // Count non-drum tracks for channel assignment
  const totalNonDrumTracks = composition.tracks.filter(
    t => (t.instrumentId || 'piano') !== 'drum-kit'
  ).length;

  let nonDrumIndex = 0;

  for (let i = 0; i < composition.tracks.length; i++) {
    const track = composition.tracks[i];
    const instrumentId = track.instrumentId || 'piano';
    const isDrum = instrumentId === 'drum-kit';

    const midiTrack = midi.addTrack();
    midiTrack.name = track.name || `Track ${i + 1}`;
    midiTrack.channel = assignMidiChannel(i, isDrum, isDrum ? 0 : nonDrumIndex, totalNonDrumTracks);
    midiTrack.instrument.number = isDrum ? 0 : getGMProgram(instrumentId);

    if (!isDrum) {
      nonDrumIndex++;
    }

    // Extract notes for this single track
    const noteEvents = extractNotesForTrack(track, composition.timeSignature);

    // Add notes to track with raw velocity
    for (const event of noteEvents) {
      midiTrack.addNote({
        midi: event.midi,
        ticks: beatToTicks(event.startBeat),
        durationTicks: beatToTicks(event.durationBeats),
        velocity: event.velocity / 127,
      });
    }

    // Apply per-track expression events (fall back to global for first track)
    const trackPedalEvents = track.pedalEvents ?? (i === 0 ? composition.pedalEvents : undefined);
    const trackVolumeEvents = track.volumeEvents ?? (i === 0 ? composition.volumeEvents : undefined);
    const trackHairpinEvents = i === 0 ? composition.hairpinEvents : undefined;
    addExpressionEvents(midiTrack, trackPedalEvents, trackVolumeEvents, trackHairpinEvents, beatToTicks);
  }

  return midi.toArray().buffer as ArrayBuffer;
}

/**
 * Export a single composition track as a standalone MIDI file.
 *
 * Creates a complete MIDI file containing only the notes from one track,
 * preserving tempo map, time signatures, and key signature from the
 * parent composition. Used by the backend export service so each track
 * can be rendered independently by sfizz (which doesn't support
 * track selection from a multi-track MIDI).
 *
 * @param composition - The parent composition (for header metadata)
 * @param trackIndex  - Zero-based index of the track to export
 * @returns ArrayBuffer containing a single-track MIDI file
 */
export function compositionTrackToMidi(
  composition: Composition,
  trackIndex: number,
  options?: { stripCC?: number[]; releaseTailSeconds?: number; velocityTransform?: (velocity: number) => number }
): ArrayBuffer {
  if (trackIndex < 0 || trackIndex >= composition.tracks.length) {
    throw new Error(
      `Track index ${trackIndex} out of range (0..${composition.tracks.length - 1})`
    );
  }

  const midi = new Midi();
  const { beatToTicks } = setupMidiHeader(midi, composition);

  // Track 0: meta track
  const metaTrack = midi.addTrack();
  metaTrack.name = 'Meta';

  // Track 1: the single instrument track
  const track = composition.tracks[trackIndex];
  const instrumentId = track.instrumentId || 'piano';
  const isDrum = instrumentId === 'drum-kit';

  const midiTrack = midi.addTrack();
  midiTrack.name = track.name || `Track ${trackIndex + 1}`;
  midiTrack.channel = isDrum ? 9 : 0;
  midiTrack.instrument.number = isDrum ? 0 : getGMProgram(instrumentId);

  const noteEvents = extractNotesForTrack(track, composition.timeSignature);
  for (const event of noteEvents) {
    const vel = options?.velocityTransform
      ? options.velocityTransform(event.velocity)
      : event.velocity;
    midiTrack.addNote({
      midi: event.midi,
      ticks: beatToTicks(event.startBeat),
      durationTicks: beatToTicks(event.durationBeats),
      velocity: vel / 127,
    });
  }

  // Expression events: use per-track events if available, fall back to global
  const trackPedalEvents = track.pedalEvents ?? composition.pedalEvents;
  const trackVolumeEvents = track.volumeEvents ?? composition.volumeEvents;
  const stripCCSet = options?.stripCC ? new Set(options.stripCC) : undefined;
  addExpressionEvents(midiTrack, trackPedalEvents, trackVolumeEvents, composition.hairpinEvents, beatToTicks, stripCCSet);

  // Pad MIDI with a tail marker so sfizz --use-eot renders release/decay tails
  if (options?.releaseTailSeconds && noteEvents.length > 0) {
    const lastNoteOffBeat = Math.max(
      ...noteEvents.map(e => e.startBeat + e.durationBeats)
    );
    const tempo = composition.tempo || 120;
    const tailBeats = options.releaseTailSeconds * (tempo / 60);
    midiTrack.addCC({
      number: 123, // All Notes Off
      value: 0,
      ticks: beatToTicks(lastNoteOffBeat + tailBeats),
    });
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
