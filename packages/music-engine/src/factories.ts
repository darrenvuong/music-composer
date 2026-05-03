import type {
  Note,
  Rest,
  Chord,
  Tuplet,
  TupletRatio,
  Duration,
  Pitch,
  Accidental,
  Measure,
  Voice,
  Track,
  Composition,
  TimeSignature,
  KeySignature,
  NoteElement,
  Dynamic,
  ArticulationType,
  GraceNote,
  Stave,
  ClefType,
} from 'types';
import { QUARTER_NOTE } from './duration';
import { getInstrument } from './instruments';

// Simple ID generator (UUID would be better in production, but this is fine for now)
let idCounter = 0;
export function generateId(prefix: string): string {
  idCounter++;
  return `${prefix}-${Date.now()}-${idCounter}`;
}

// Note factories
export function createNote(
  pitch: Pitch,
  duration: Duration = QUARTER_NOTE,
  options?: {
    accidental?: Accidental;
    tieStart?: boolean;
    tieEnd?: boolean;
    velocity?: number;
    dynamic?: Dynamic;
    articulations?: ArticulationType[];
    startBeat?: number;
    graceNotes?: GraceNote[];
  }
): Note {
  return {
    type: 'note',
    id: generateId('note'),
    pitch,
    duration,
    accidental: options?.accidental,
    tieStart: options?.tieStart,
    tieEnd: options?.tieEnd,
    velocity: options?.velocity,
    dynamic: options?.dynamic,
    articulations: options?.articulations,
    startBeat: options?.startBeat,
    graceNotes: options?.graceNotes,
  };
}

export function createRest(
  duration: Duration = QUARTER_NOTE,
  options?: { dynamic?: Dynamic }
): Rest {
  return {
    type: 'rest',
    id: generateId('rest'),
    duration,
    dynamic: options?.dynamic,
  };
}

export function createChord(
  notes: { pitch: Pitch; accidental?: Accidental }[],
  duration: Duration = QUARTER_NOTE,
  options?: {
    tieStart?: boolean;
    tieEnd?: boolean;
    velocity?: number;
    dynamic?: Dynamic;
    articulations?: ArticulationType[];
    startBeat?: number;
  }
): Chord {
  return {
    type: 'chord',
    id: generateId('chord'),
    notes,
    duration,
    tieStart: options?.tieStart,
    tieEnd: options?.tieEnd,
    velocity: options?.velocity,
    dynamic: options?.dynamic,
    articulations: options?.articulations,
    startBeat: options?.startBeat,
  };
}

export function createTuplet(
  elements: NoteElement[],
  ratio: TupletRatio = { actual: 3, normal: 2 },
  options?: { bracket?: boolean }
): Tuplet {
  return {
    type: 'tuplet',
    id: generateId('tuplet'),
    elements,
    ratio,
    bracket: options?.bracket ?? true,
  };
}

// Hierarchy factories
export function createMeasure(
  number: number,
  elements: (Note | Rest | Chord | Tuplet)[] = [],
  timeSignature?: TimeSignature
): Measure {
  return {
    id: generateId('measure'),
    number,
    elements,
    timeSignature,
  };
}

export function createVoice(measures: Measure[] = [], name?: string): Voice {
  return {
    id: generateId('voice'),
    name,
    measures,
  };
}

/**
 * Create a stave with the specified clef and an empty voice.
 */
export function createStave(clef: ClefType): Stave {
  return {
    id: generateId('stave'),
    clef,
    voices: [createVoice()],
  };
}

/**
 * Create a track for an instrument.
 *
 * Uses the instrument registry to determine default clefs and create
 * appropriate staves. Falls back to a single treble clef stave if
 * the instrument is not found.
 */
export function createTrack(
  instrumentId: string,
  name?: string,
  options?: {
    staves?: Stave[];
    transposition?: number;
    volume?: number;
    pan?: number;
    muted?: boolean;
    solo?: boolean;
  }
): Track {
  const instrument = getInstrument(instrumentId);
  const clefs = instrument?.defaultClefs ?? ['treble'];

  return {
    id: generateId('track'),
    name: name ?? instrument?.name ?? instrumentId,
    instrumentId,
    transposition: options?.transposition,
    staves: options?.staves ?? clefs.map((clef) => createStave(clef)),
    volume: options?.volume ?? 1,
    pan: options?.pan ?? 0,
    muted: options?.muted ?? false,
    solo: options?.solo ?? false,
  };
}

export function createComposition(
  title: string,
  options?: {
    composer?: string;
    timeSignature?: TimeSignature;
    keySignature?: KeySignature;
    tempo?: number;
    tracks?: Track[];
  }
): Composition {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: generateId('composition'),
    title,
    composer: options?.composer,
    timeSignature: options?.timeSignature ?? { numerator: 4, denominator: 4 },
    keySignature: options?.keySignature ?? { fifths: 0, mode: 'major' },
    tempo: options?.tempo ?? 120,
    tracks: options?.tracks ?? [createTrack('piano', 'Piano')],
    createdAt: now,
    updatedAt: now,
  };
}

// Convenience pitch factory
export function pitch(step: Pitch['step'], octave: number, alter?: Pitch['alter']): Pitch {
  return { step, octave, alter };
}
