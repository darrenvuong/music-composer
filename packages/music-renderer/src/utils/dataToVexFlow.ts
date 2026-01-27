import { StaveNote, Voice, Accidental } from 'vexflow';
import type {
  NoteElement,
  Note,
  Rest,
  Chord,
  Duration,
  Measure,
  TimeSignature,
  Pitch,
  Accidental as AccidentalType,
} from 'types';

/**
 * Convert Duration (numerator/denominator) to VexFlow duration string.
 * VexFlow uses strings like 'w' (whole), 'h' (half), 'q' (quarter), etc.
 */
export function durationToVexFlow(duration: Duration, isDotted = false): string {
  const { numerator, denominator } = duration;

  // Standard duration mappings
  if (numerator === 1) {
    let base = '';
    switch (denominator) {
      case 1: base = 'w'; break;   // whole
      case 2: base = 'h'; break;   // half
      case 4: base = 'q'; break;   // quarter
      case 8: base = '8'; break;   // eighth
      case 16: base = '16'; break; // sixteenth
      case 32: base = '32'; break; // thirty-second
      default: base = 'q';         // fallback to quarter
    }
    return isDotted ? base + 'd' : base;
  }

  // Dotted durations (3/8 = dotted quarter, etc.)
  if (numerator === 3) {
    switch (denominator) {
      case 2: return 'wd';  // dotted whole (3/2)
      case 4: return 'hd';  // dotted half (3/4)
      case 8: return 'qd';  // dotted quarter (3/8)
      case 16: return '8d'; // dotted eighth (3/16)
      case 32: return '16d'; // dotted sixteenth (3/32)
    }
  }

  // Fallback to quarter note for unrecognized durations
  console.warn(`Unrecognized duration: ${numerator}/${denominator}, using quarter`);
  return 'q';
}

/**
 * Convert Pitch to VexFlow key string format.
 * VexFlow uses format like "C/4", "F#/5", "Bb/3"
 */
export function pitchToVexFlowKey(pitch: Pitch): string {
  let note = pitch.step.toLowerCase();

  // Add accidental suffix
  if (pitch.alter === 1) note += '#';
  else if (pitch.alter === 2) note += '##';
  else if (pitch.alter === -1) note += 'b';
  else if (pitch.alter === -2) note += 'bb';

  return `${note}/${pitch.octave}`;
}

/**
 * Convert Accidental type to VexFlow accidental string.
 */
function accidentalToVexFlow(accidental: AccidentalType): string {
  switch (accidental) {
    case 'sharp': return '#';
    case 'flat': return 'b';
    case 'natural': return 'n';
    case 'double-sharp': return '##';
    case 'double-flat': return 'bb';
  }
}

// Highlight color for currently playing notes
const HIGHLIGHT_COLOR = '#2196F3';

/**
 * Convert a single NoteElement to a VexFlow StaveNote.
 * Handles Note, Rest, and Chord types via discriminated union.
 */
export function noteElementToStaveNote(
  element: NoteElement,
  clef: 'treble' | 'bass' = 'treble',
  isDotted = false,
  isHighlighted = false
): StaveNote {
  const duration = durationToVexFlow(element.duration, isDotted);

  switch (element.type) {
    case 'note': {
      const note = element as Note;
      const key = pitchToVexFlowKey(note.pitch);
      const staveNote = new StaveNote({
        keys: [key],
        duration,
        clef,
      });

      // Add explicit accidental if specified
      if (note.accidental) {
        const accType = accidentalToVexFlow(note.accidental);
        staveNote.addModifier(new Accidental(accType), 0);
      }

      // Apply highlight styling
      if (isHighlighted) {
        staveNote.setStyle({ fillStyle: HIGHLIGHT_COLOR, strokeStyle: HIGHLIGHT_COLOR });
      }

      return staveNote;
    }

    case 'rest': {
      // Rest uses 'r' suffix and standard rest position
      const restDuration = duration + 'r';
      const staveNote = new StaveNote({
        keys: [clef === 'treble' ? 'b/4' : 'd/3'], // Standard rest position
        duration: restDuration,
        clef,
      });

      if (isHighlighted) {
        staveNote.setStyle({ fillStyle: HIGHLIGHT_COLOR, strokeStyle: HIGHLIGHT_COLOR });
      }

      return staveNote;
    }

    case 'chord': {
      const chord = element as Chord;
      const keys = chord.notes.map(n => pitchToVexFlowKey(n.pitch));
      const staveNote = new StaveNote({
        keys,
        duration,
        clef,
      });

      // Add accidentals for each note in chord
      chord.notes.forEach((n, index) => {
        if (n.accidental) {
          const accType = accidentalToVexFlow(n.accidental);
          staveNote.addModifier(new Accidental(accType), index);
        }
      });

      if (isHighlighted) {
        staveNote.setStyle({ fillStyle: HIGHLIGHT_COLOR, strokeStyle: HIGHLIGHT_COLOR });
      }

      return staveNote;
    }
  }
}

/**
 * Convert a Measure to a VexFlow Voice with StaveNotes.
 * Uses SOFT mode to allow incomplete measures during editing.
 */
export function measureToVoice(
  measure: Measure,
  timeSignature: TimeSignature,
  clef: 'treble' | 'bass' = 'treble',
  highlightedElementId?: string | null
): Voice {
  const voice = new Voice({
    numBeats: timeSignature.numerator,
    beatValue: timeSignature.denominator,
  });

  // Use SOFT mode to allow incomplete voices during editing
  // This prevents "IncompleteVoice" errors when measure has fewer than full beats
  voice.setMode(Voice.Mode.SOFT);

  // Convert each element to StaveNote
  // Note: Tuplets need special handling (deferred for basic editing)
  const staveNotes = measure.elements
    .filter((el): el is NoteElement => el.type !== 'tuplet')
    .map(el => noteElementToStaveNote(el, clef, false, el.id === highlightedElementId));

  voice.addTickables(staveNotes);
  return voice;
}

/**
 * Get VexFlow time signature string.
 */
export function timeSignatureToVexFlow(ts: TimeSignature): string {
  return `${ts.numerator}/${ts.denominator}`;
}

/**
 * Get VexFlow key signature string from fifths.
 */
export function keySignatureToVexFlow(fifths: number): string {
  const keyMap: Record<number, string> = {
    [-7]: 'Cb', [-6]: 'Gb', [-5]: 'Db', [-4]: 'Ab',
    [-3]: 'Eb', [-2]: 'Bb', [-1]: 'F', [0]: 'C',
    [1]: 'G', [2]: 'D', [3]: 'A', [4]: 'E',
    [5]: 'B', [6]: 'F#', [7]: 'C#',
  };
  return keyMap[fifths] ?? 'C';
}
