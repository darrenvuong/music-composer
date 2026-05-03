import { Composition, Note, Chord, Rest, Track } from 'types';

export function createComposition(overrides: Partial<Composition> = {}): Composition {
  return {
    schemaVersion: 1,
    id: 'test-composition',
    title: 'Test',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 120,
    tracks: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

export function createNote(
  pitch: { step: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'; octave: number; alter?: -2 | -1 | 0 | 1 | 2 },
  duration: { numerator: number; denominator: number },
  extras: Partial<Note> = {}
): Note {
  return {
    type: 'note',
    id: `note-${Date.now()}-${Math.random()}`,
    pitch,
    duration,
    ...extras,
  };
}

export function createChord(
  pitches: Array<{ step: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'; octave: number; alter?: -2 | -1 | 0 | 1 | 2 }>,
  duration: { numerator: number; denominator: number },
  extras: Partial<Chord> = {}
): Chord {
  return {
    type: 'chord',
    id: `chord-${Date.now()}-${Math.random()}`,
    notes: pitches.map((p) => ({ pitch: p })),
    duration,
    ...extras,
  };
}

export function createRest(
  duration: { numerator: number; denominator: number },
  extras: Partial<Rest> = {}
): Rest {
  return {
    type: 'rest',
    id: `rest-${Date.now()}-${Math.random()}`,
    duration,
    ...extras,
  };
}

export function compositionWithElements(
  elements: Array<Note | Chord | Rest>,
  compositionOverrides: Partial<Composition> = {}
): Composition {
  return createComposition({
    tracks: [
      {
        id: 'track-1',
        name: 'Piano',
        staves: [
          {
            id: 'stave-1',
            clef: 'treble',
            voices: [
              {
                id: 'voice-1',
                measures: [
                  {
                    id: 'measure-1',
                    number: 1,
                    elements,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    ...compositionOverrides,
  });
}

/**
 * Create a track with elements for a specific instrument.
 */
export function createTrack(
  id: string,
  name: string,
  instrumentId: string,
  elements: Array<Note | Chord | Rest>
): Track {
  return {
    id,
    name,
    instrumentId,
    staves: [
      {
        id: `${id}-stave-1`,
        clef: 'treble',
        voices: [
          {
            id: `${id}-voice-1`,
            measures: [
              {
                id: `${id}-measure-1`,
                number: 1,
                elements,
              },
            ],
          },
        ],
      },
    ],
  };
}

/**
 * Create a composition with multiple tracks, each with its own instrument and elements.
 */
export function compositionWithMultiTracks(
  trackDefs: Array<{ id: string; name: string; instrumentId: string; elements: Array<Note | Chord | Rest> }>,
  compositionOverrides: Partial<Composition> = {}
): Composition {
  return createComposition({
    tracks: trackDefs.map(def => createTrack(def.id, def.name, def.instrumentId, def.elements)),
    ...compositionOverrides,
  });
}
