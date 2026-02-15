/**
 * Multi-Track Demo Composition
 *
 * A comprehensive E2E test composition with multiple instruments:
 * - Piano (HQ - SplendidGrandPiano) - Grand staff
 * - Violin (GM) - Treble clef melody
 * - Cello (GM) - Bass clef harmony
 * - Flute (GM) - Treble clef counter-melody
 * - Timpani (VCSL) - Bass clef percussion
 *
 * Tests:
 * - Multiple tracks with different instruments
 * - Grand staff (piano) and single staff instruments
 * - Both GM and VCSL sound libraries
 * - Multi-track playback with different timbres
 * - Mute/solo/volume controls
 * - Various note durations, chords, dynamics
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
  volume: 0.85,
  pan: 0.2, // Slightly right
  muted: false,
  solo: false,
};

// ============================================
// VIOLIN TRACK (Treble Clef) - GM
// ============================================

// Violin - High melody line (8 measures)
const violinMeasures: Measure[] = [
  // Measure 1: Rest then enter with high G
  measure(1, [
    { type: 'rest', id: genId('rest'), duration: { numerator: 1, denominator: 2 } } as Rest,
    note('G', 5, 1, 4),
    note('A', 5, 1, 4),
  ]),
  // Measure 2: Soaring melody
  measure(2, [
    note('B', 5, 1, 4),
    note('C', 6, 1, 4),
    note('D', 6, 1, 4),
    note('E', 6, 1, 4),
  ]),
  // Measure 3: Peak and descend
  measure(3, [
    note('D', 6, 1, 2),
    note('B', 5, 1, 4),
    note('G', 5, 1, 4),
  ]),
  // Measure 4: Resolution phrase
  measure(4, [
    note('A', 5, 1, 2),
    note('G', 5, 1, 2),
  ]),
  // Measure 5: Second phrase - F major color
  measure(5, [
    note('A', 5, 1, 4),
    note('C', 6, 1, 4),
    note('F', 6, 1, 4),
    note('E', 6, 1, 4),
  ]),
  // Measure 6: Dialogue with flute
  measure(6, [
    note('D', 6, 1, 2),
    { type: 'rest', id: genId('rest'), duration: { numerator: 1, denominator: 4 } } as Rest,
    note('G', 5, 1, 4),
  ]),
  // Measure 7: Building to finale
  measure(7, [
    note('A', 5, 1, 4),
    note('B', 5, 1, 4),
    note('C', 6, 1, 4),
    note('D', 6, 1, 4),
  ]),
  // Measure 8: Final high E to C
  measure(8, [
    note('E', 6, 1, 2),
    note('C', 6, 1, 2),
  ]),
];

// Create violin track
const violinTrack: Track = {
  id: genId('track'),
  name: 'Violin',
  instrumentId: 'violin',
  staves: [
    stave('treble', [voice(violinMeasures)]),
  ],
  parts: [],
  volume: 0.8,
  pan: -0.3, // Left
  muted: false,
  solo: false,
};

// ============================================
// FLUTE TRACK (Treble Clef) - GM
// ============================================

// Flute - Counter melody, lighter texture (8 measures)
const fluteMeasures: Measure[] = [
  // Measure 1: Enter after violin
  measure(1, [
    { type: 'rest', id: genId('rest'), duration: { numerator: 3, denominator: 4 } } as Rest,
    note('E', 6, 1, 4),
  ]),
  // Measure 2: Arpeggiated response
  measure(2, [
    note('G', 6, 1, 4),
    note('E', 6, 1, 4),
    note('C', 6, 1, 4),
    note('G', 5, 1, 4),
  ]),
  // Measure 3: Trill-like figure
  measure(3, [
    note('A', 5, 1, 8),
    note('B', 5, 1, 8),
    note('A', 5, 1, 8),
    note('B', 5, 1, 8),
    note('C', 6, 1, 4),
    note('D', 6, 1, 4),
  ]),
  // Measure 4: Echo violin
  measure(4, [
    note('E', 6, 1, 4),
    note('D', 6, 1, 4),
    note('C', 6, 1, 4),
    note('B', 5, 1, 4),
  ]),
  // Measure 5: High register
  measure(5, [
    note('C', 7, 1, 2),
    note('A', 6, 1, 4),
    note('F', 6, 1, 4),
  ]),
  // Measure 6: Answer to violin
  measure(6, [
    { type: 'rest', id: genId('rest'), duration: { numerator: 1, denominator: 2 } } as Rest,
    note('B', 6, 1, 4),
    note('A', 6, 1, 4),
  ]),
  // Measure 7: Cascading run
  measure(7, [
    note('G', 6, 1, 4),
    note('F', 6, 1, 4),
    note('E', 6, 1, 4),
    note('D', 6, 1, 4),
  ]),
  // Measure 8: Final flutter to G
  measure(8, [
    note('C', 6, 1, 4),
    note('E', 6, 1, 4),
    note('G', 6, 1, 2),
  ]),
];

// Create flute track
const fluteTrack: Track = {
  id: genId('track'),
  name: 'Flute',
  instrumentId: 'flute',
  staves: [
    stave('treble', [voice(fluteMeasures)]),
  ],
  parts: [],
  volume: 0.7, // Softer to blend
  pan: 0.4, // Right
  muted: false,
  solo: false,
};

// ============================================
// TIMPANI TRACK (Bass Clef) - VCSL
// ============================================

// Timpani - Rhythmic punctuation (8 measures)
const timpaniMeasures: Measure[] = [
  // Measure 1: Opening hit
  measure(1, [
    note('C', 3, 1, 4, { velocity: 100 }),
    { type: 'rest', id: genId('rest'), duration: { numerator: 3, denominator: 4 } } as Rest,
  ]),
  // Measure 2: Rest (let strings speak)
  measure(2, [
    { type: 'rest', id: genId('rest'), duration: { numerator: 1, denominator: 1 } } as Rest,
  ]),
  // Measure 3: G pedal point
  measure(3, [
    note('G', 2, 1, 2, { velocity: 90 }),
    { type: 'rest', id: genId('rest'), duration: { numerator: 1, denominator: 2 } } as Rest,
  ]),
  // Measure 4: Roll on C
  measure(4, [
    note('C', 3, 1, 1, { velocity: 85 }),
  ]),
  // Measure 5: F then C
  measure(5, [
    note('F', 2, 1, 2, { velocity: 80 }),
    note('C', 3, 1, 2, { velocity: 75 }),
  ]),
  // Measure 6: Building tension
  measure(6, [
    note('G', 2, 1, 4, { velocity: 70 }),
    note('G', 2, 1, 4, { velocity: 80 }),
    note('G', 2, 1, 4, { velocity: 90 }),
    note('G', 2, 1, 4, { velocity: 100 }),
  ]),
  // Measure 7: Dramatic pause then hit
  measure(7, [
    { type: 'rest', id: genId('rest'), duration: { numerator: 1, denominator: 2 } } as Rest,
    note('D', 3, 1, 4, { velocity: 100 }),
    note('G', 2, 1, 4, { velocity: 100 }),
  ]),
  // Measure 8: Final C with full resonance
  measure(8, [
    note('C', 3, 1, 1, { velocity: 110 }),
  ]),
];

// Create timpani track
const timpaniTrack: Track = {
  id: genId('track'),
  name: 'Timpani',
  instrumentId: 'timpani',
  staves: [
    stave('bass', [voice(timpaniMeasures)]),
  ],
  parts: [],
  volume: 0.75,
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
  tracks: [pianoTrack, violinTrack, celloTrack, fluteTrack, timpaniTrack],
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

  // Helper to refresh measures with new IDs
  const refreshMeasures = (measures: Measure[]) =>
    measures.map((m) => ({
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
          { id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(pianoTrebleMeasures) }] },
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: refreshMeasures(pianoBassMeasures) }] },
        ],
        parts: [],
        volume: 1,
        pan: 0,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Violin',
        instrumentId: 'violin',
        staves: [
          { id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(violinMeasures) }] },
        ],
        parts: [],
        volume: 0.8,
        pan: -0.3,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Cello',
        instrumentId: 'cello',
        staves: [
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: refreshMeasures(celloMeasures) }] },
        ],
        parts: [],
        volume: 0.85,
        pan: 0.2,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Flute',
        instrumentId: 'flute',
        staves: [
          { id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(fluteMeasures) }] },
        ],
        parts: [],
        volume: 0.7,
        pan: 0.4,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Timpani',
        instrumentId: 'timpani',
        staves: [
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: refreshMeasures(timpaniMeasures) }] },
        ],
        parts: [],
        volume: 0.75,
        pan: 0,
        muted: false,
        solo: false,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
