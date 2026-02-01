/**
 * Multi-Track Demo Composition
 *
 * A pre-built composition with Piano and Cello tracks to demonstrate
 * multi-track functionality:
 * - Multiple tracks with different instruments
 * - Grand staff (piano) and single staff (cello)
 * - Multi-track playback with different timbres
 * - Mute/solo/volume controls
 */

import type { Composition, Measure, Note, Rest, Chord, Stave, Voice, Track, Pitch } from 'types';

type Alter = Pitch['alter'];

// Helper to generate unique IDs
let idCounter = 0;
function genId(prefix: string): string {
  idCounter++;
  return `${prefix}-demo-${Date.now()}-${idCounter}`;
}

// Note helper
function note(
  step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B',
  octave: number,
  durNum: number = 1,
  durDen: number = 4,
  options?: { alter?: Alter; velocity?: number; startBeat?: number }
): Note {
  return {
    type: 'note',
    id: genId('note'),
    pitch: { step, octave, alter: options?.alter },
    duration: { numerator: durNum, denominator: durDen },
    velocity: options?.velocity ?? 80,
    startBeat: options?.startBeat,
  };
}

// Chord helper
function chord(
  notes: Array<{ step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'; octave: number; alter?: Alter }>,
  durNum: number = 1,
  durDen: number = 4,
  options?: { velocity?: number; startBeat?: number }
): Chord {
  return {
    type: 'chord',
    id: genId('chord'),
    notes: notes.map(n => ({ pitch: { step: n.step, octave: n.octave, alter: n.alter } })),
    duration: { numerator: durNum, denominator: durDen },
    velocity: options?.velocity ?? 80,
    startBeat: options?.startBeat,
  };
}

// Create measure helper
function measure(num: number, elements: (Note | Rest | Chord)[]): Measure {
  return {
    id: genId('measure'),
    number: num,
    elements,
  };
}

// Create voice helper
function voice(measures: Measure[]): Voice {
  return {
    id: genId('voice'),
    measures,
  };
}

// Create stave helper
function stave(clef: 'treble' | 'bass', voices: Voice[]): Stave {
  return {
    id: genId('stave'),
    clef,
    voices,
  };
}

// ============================================
// PIANO TRACK (Grand Staff - Treble + Bass)
// ============================================

// Piano treble clef - Main melody (8 measures)
const pianoTrebleMeasures: Measure[] = [
  // Measure 1: C major arpeggio up
  measure(1, [
    note('C', 5, 1, 4),
    note('E', 5, 1, 4),
    note('G', 5, 1, 4),
    note('C', 6, 1, 4),
  ]),
  // Measure 2: Descending melody
  measure(2, [
    note('B', 5, 1, 4),
    note('A', 5, 1, 4),
    note('G', 5, 1, 4),
    note('E', 5, 1, 4),
  ]),
  // Measure 3: G major chord then melody
  measure(3, [
    chord([{ step: 'G', octave: 5 }, { step: 'B', octave: 5 }, { step: 'D', octave: 6 }], 1, 2),
    note('C', 5, 1, 4),
    note('D', 5, 1, 4),
  ]),
  // Measure 4: Resolution to C
  measure(4, [
    note('E', 5, 1, 2),
    chord([{ step: 'C', octave: 5 }, { step: 'E', octave: 5 }, { step: 'G', octave: 5 }], 1, 2),
  ]),
  // Measure 5: F major section
  measure(5, [
    note('F', 5, 1, 4),
    note('A', 5, 1, 4),
    note('C', 6, 1, 4),
    note('A', 5, 1, 4),
  ]),
  // Measure 6: G7 passage
  measure(6, [
    note('G', 5, 1, 4),
    note('B', 5, 1, 4),
    note('D', 6, 1, 4),
    note('F', 6, 1, 4),
  ]),
  // Measure 7: Return to C
  measure(7, [
    note('E', 6, 1, 2),
    note('D', 6, 1, 4),
    note('C', 6, 1, 4),
  ]),
  // Measure 8: Final cadence
  measure(8, [
    chord([{ step: 'C', octave: 5 }, { step: 'E', octave: 5 }, { step: 'G', octave: 5 }, { step: 'C', octave: 6 }], 1, 1),
  ]),
];

// Piano bass clef - Accompaniment (8 measures)
const pianoBassMeasures: Measure[] = [
  // Measure 1: C bass with octaves
  measure(1, [
    note('C', 3, 1, 2),
    note('G', 3, 1, 2),
  ]),
  // Measure 2: A minor bass
  measure(2, [
    note('A', 2, 1, 2),
    note('E', 3, 1, 2),
  ]),
  // Measure 3: G bass
  measure(3, [
    note('G', 2, 1, 2),
    note('D', 3, 1, 2),
  ]),
  // Measure 4: C bass whole note
  measure(4, [
    note('C', 3, 1, 1),
  ]),
  // Measure 5: F bass
  measure(5, [
    note('F', 2, 1, 2),
    note('C', 3, 1, 2),
  ]),
  // Measure 6: G bass
  measure(6, [
    note('G', 2, 1, 2),
    note('B', 2, 1, 2),
  ]),
  // Measure 7: E minor to G
  measure(7, [
    note('E', 3, 1, 2),
    note('G', 2, 1, 2),
  ]),
  // Measure 8: Final C chord
  measure(8, [
    chord([{ step: 'C', octave: 2 }, { step: 'G', octave: 2 }, { step: 'C', octave: 3 }], 1, 1),
  ]),
];

// Create piano track with both staves
const pianoTrack: Track = {
  id: genId('track'),
  name: 'Piano',
  instrumentId: 'piano',
  staves: [
    stave('treble', [voice(pianoTrebleMeasures)]),
    stave('bass', [voice(pianoBassMeasures)]),
  ],
  parts: [], // Empty for backward compat
  volume: 1,
  pan: 0,
  muted: false,
  solo: false,
};

// ============================================
// CELLO TRACK (Bass Clef)
// ============================================

// Cello - Counter melody and bass line (8 measures)
const celloMeasures: Measure[] = [
  // Measure 1: Long C pedal
  measure(1, [
    note('C', 3, 1, 1),
  ]),
  // Measure 2: Moving bass line
  measure(2, [
    note('A', 2, 1, 2),
    note('B', 2, 1, 2),
  ]),
  // Measure 3: G with movement
  measure(3, [
    note('G', 2, 1, 2),
    note('A', 2, 1, 4),
    note('B', 2, 1, 4),
  ]),
  // Measure 4: Resolution
  measure(4, [
    note('C', 3, 1, 1),
  ]),
  // Measure 5: Counter melody in higher register
  measure(5, [
    note('A', 3, 1, 4),
    note('G', 3, 1, 4),
    note('F', 3, 1, 4),
    note('E', 3, 1, 4),
  ]),
  // Measure 6: Walking bass
  measure(6, [
    note('D', 3, 1, 4),
    note('E', 3, 1, 4),
    note('F', 3, 1, 4),
    note('G', 3, 1, 4),
  ]),
  // Measure 7: Melodic line
  measure(7, [
    note('A', 3, 1, 2),
    note('G', 3, 1, 4),
    note('F', 3, 1, 4),
  ]),
  // Measure 8: Final low C
  measure(8, [
    note('C', 2, 1, 1),
  ]),
];

// Create cello track
const celloTrack: Track = {
  id: genId('track'),
  name: 'Cello',
  instrumentId: 'cello',
  staves: [
    stave('bass', [voice(celloMeasures)]),
  ],
  parts: [], // Empty for backward compat
  volume: 0.9, // Slightly lower to blend with piano
  pan: 0,
  muted: false,
  solo: false,
};

// ============================================
// COMPLETE COMPOSITION
// ============================================

export const multiTrackDemo: Composition = {
  schemaVersion: 1,
  id: genId('composition'),
  title: 'Multi-Track Demo',
  composer: 'Demo Composer',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: { fifths: 0, mode: 'major' }, // C major
  tempo: 100,
  tracks: [pianoTrack, celloTrack],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * Get a fresh copy of the multi-track demo composition.
 * Call this to get a new instance with fresh IDs.
 */
export function getMultiTrackDemo(): Composition {
  // Reset ID counter for fresh IDs
  idCounter = 0;

  // Recreate the composition with fresh IDs
  const freshPianoTreble = pianoTrebleMeasures.map((m) => ({
    ...m,
    id: genId('measure'),
    elements: m.elements.map(e => ({ ...e, id: genId(e.type) })),
  }));

  const freshPianoBass = pianoBassMeasures.map((m) => ({
    ...m,
    id: genId('measure'),
    elements: m.elements.map(e => ({ ...e, id: genId(e.type) })),
  }));

  const freshCello = celloMeasures.map((m) => ({
    ...m,
    id: genId('measure'),
    elements: m.elements.map(e => ({ ...e, id: genId(e.type) })),
  }));

  return {
    schemaVersion: 1,
    id: genId('composition'),
    title: 'Multi-Track Demo',
    composer: 'Demo Composer',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 100,
    tracks: [
      {
        id: genId('track'),
        name: 'Piano',
        instrumentId: 'piano',
        staves: [
          { id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: freshPianoTreble }] },
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: freshPianoBass }] },
        ],
        parts: [],
        volume: 1,
        pan: 0,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Cello',
        instrumentId: 'cello',
        staves: [
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: freshCello }] },
        ],
        parts: [],
        volume: 0.9,
        pan: 0,
        muted: false,
        solo: false,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
