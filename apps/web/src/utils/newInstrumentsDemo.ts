/**
 * New Instruments Demo - Phase 8.1
 *
 * A modern groove showcasing the new instruments:
 * - Acoustic Guitar Steel (GM) - Funky chord stabs and muted strums
 * - Electric Bass (GM) - Syncopated groove
 * - Alto Saxophone (GM) - Smooth jazz/R&B melody
 * - Harp (VCSL) - Subtle color accents
 * - Celesta (GM) - Sparse atmospheric touches
 *
 * Tempo: 96 BPM (modern groove)
 * Style: Neo-soul / Contemporary Jazz
 */

import type { Composition, Measure, Note, Rest, Chord, Stave, Voice, Track, Pitch } from 'types';

type Alter = Pitch['alter'];

let idCounter = 0;
function genId(prefix: string): string {
  idCounter++;
  return `${prefix}-new-inst-demo-${Date.now()}-${idCounter}`;
}

function note(
  step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B',
  octave: number,
  durNum: number = 1,
  durDen: number = 4,
  options?: { alter?: Alter; velocity?: number }
): Note {
  return {
    type: 'note',
    id: genId('note'),
    pitch: { step, octave, alter: options?.alter },
    duration: { numerator: durNum, denominator: durDen },
    velocity: options?.velocity ?? 80,
  };
}

function chord(
  notes: Array<{ step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'; octave: number; alter?: Alter }>,
  durNum: number = 1,
  durDen: number = 4,
  options?: { velocity?: number }
): Chord {
  return {
    type: 'chord',
    id: genId('chord'),
    notes: notes.map(n => ({ pitch: { step: n.step, octave: n.octave, alter: n.alter } })),
    duration: { numerator: durNum, denominator: durDen },
    velocity: options?.velocity ?? 80,
  };
}

function rest(durNum: number = 1, durDen: number = 4): Rest {
  return {
    type: 'rest',
    id: genId('rest'),
    duration: { numerator: durNum, denominator: durDen },
  };
}

function measure(num: number, elements: (Note | Rest | Chord)[]): Measure {
  return { id: genId('measure'), number: num, elements };
}

function voice(measures: Measure[]): Voice {
  return { id: genId('voice'), measures };
}

function stave(clef: 'treble' | 'bass', voices: Voice[]): Stave {
  return { id: genId('stave'), clef, voices };
}

// ============================================
// ACOUSTIC GUITAR - Funky Chord Stabs
// Syncopated rhythm, not constant strumming
// ============================================

const guitarMeasures: Measure[] = [
  // Measure 1: Cmaj7 groove - off-beat stabs
  measure(1, [
    rest(1, 8),
    chord([{ step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }, { step: 'B', octave: 4 }], 1, 8, { velocity: 85 }),
    rest(1, 4),
    chord([{ step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }], 1, 8, { velocity: 75 }),
    rest(1, 8),
    chord([{ step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'B', octave: 4 }], 1, 4, { velocity: 70 }),
  ]),
  // Measure 2: Dm7 - syncopated
  measure(2, [
    rest(1, 4),
    chord([{ step: 'D', octave: 4 }, { step: 'F', octave: 4 }, { step: 'A', octave: 4 }, { step: 'C', octave: 5 }], 1, 8, { velocity: 80 }),
    rest(1, 8),
    rest(1, 8),
    chord([{ step: 'D', octave: 4 }, { step: 'F', octave: 4 }, { step: 'A', octave: 4 }], 1, 8, { velocity: 85 }),
    chord([{ step: 'D', octave: 4 }, { step: 'A', octave: 4 }, { step: 'C', octave: 5 }], 1, 4, { velocity: 75 }),
  ]),
  // Measure 3: Em7 - sparse
  measure(3, [
    chord([{ step: 'E', octave: 4 }, { step: 'G', octave: 4 }, { step: 'B', octave: 4 }, { step: 'D', octave: 5 }], 1, 4, { velocity: 85 }),
    rest(1, 8),
    chord([{ step: 'E', octave: 4 }, { step: 'G', octave: 4 }, { step: 'B', octave: 4 }], 1, 8, { velocity: 70 }),
    rest(1, 4),
    chord([{ step: 'E', octave: 4 }, { step: 'B', octave: 4 }, { step: 'D', octave: 5 }], 1, 4, { velocity: 75 }),
  ]),
  // Measure 4: Fmaj7 to G - movement
  measure(4, [
    rest(1, 8),
    chord([{ step: 'F', octave: 4 }, { step: 'A', octave: 4 }, { step: 'C', octave: 5 }, { step: 'E', octave: 5 }], 1, 4, { velocity: 80 }),
    rest(1, 8),
    chord([{ step: 'G', octave: 4 }, { step: 'B', octave: 4 }, { step: 'D', octave: 5 }], 1, 4, { velocity: 85 }),
    rest(1, 4),
  ]),
  // Measure 5: Am7 pocket
  measure(5, [
    rest(1, 8),
    chord([{ step: 'A', octave: 3 }, { step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }], 1, 8, { velocity: 85 }),
    rest(1, 8),
    chord([{ step: 'A', octave: 3 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }], 1, 8, { velocity: 75 }),
    rest(1, 4),
    chord([{ step: 'A', octave: 3 }, { step: 'C', octave: 4 }, { step: 'G', octave: 4 }], 1, 4, { velocity: 80 }),
  ]),
  // Measure 6: Dm9 color
  measure(6, [
    rest(1, 4),
    chord([{ step: 'D', octave: 4 }, { step: 'F', octave: 4 }, { step: 'A', octave: 4 }, { step: 'E', octave: 5 }], 1, 4, { velocity: 80 }),
    rest(1, 8),
    chord([{ step: 'D', octave: 4 }, { step: 'A', octave: 4 }, { step: 'C', octave: 5 }], 1, 8, { velocity: 75 }),
    rest(1, 4),
  ]),
  // Measure 7: Build - G7
  measure(7, [
    chord([{ step: 'G', octave: 4 }, { step: 'B', octave: 4 }, { step: 'D', octave: 5 }, { step: 'F', octave: 5 }], 1, 8, { velocity: 90 }),
    rest(1, 8),
    chord([{ step: 'G', octave: 4 }, { step: 'B', octave: 4 }, { step: 'F', octave: 5 }], 1, 8, { velocity: 85 }),
    rest(1, 8),
    chord([{ step: 'G', octave: 4 }, { step: 'D', octave: 5 }, { step: 'F', octave: 5 }], 1, 4, { velocity: 90 }),
    rest(1, 4),
  ]),
  // Measure 8: Resolve Cmaj9
  measure(8, [
    rest(1, 8),
    chord([{ step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }, { step: 'D', octave: 5 }], 1, 2, { velocity: 85 }),
    rest(1, 8),
    rest(1, 4),
  ]),
];

const guitarTrack: Track = {
  id: genId('track'),
  name: 'Acoustic Guitar',
  instrumentId: 'acoustic-guitar-steel',
  staves: [stave('treble', [voice(guitarMeasures)])],
  parts: [],
  volume: 0.75,
  pan: -0.25,
  muted: false,
  solo: false,
};

// ============================================
// ELECTRIC BASS - Syncopated Groove
// Modern R&B/neo-soul feel
// ============================================

const bassMeasures: Measure[] = [
  // Measure 1: C groove with ghost notes feel
  measure(1, [
    note('C', 2, 1, 4, { velocity: 95 }),
    rest(1, 8),
    note('G', 2, 1, 8, { velocity: 70 }),
    note('C', 3, 1, 8, { velocity: 85 }),
    rest(1, 8),
    note('G', 2, 1, 4, { velocity: 80 }),
  ]),
  // Measure 2: D minor walk
  measure(2, [
    note('D', 2, 1, 4, { velocity: 90 }),
    note('F', 2, 1, 8, { velocity: 75 }),
    rest(1, 8),
    note('A', 2, 1, 8, { velocity: 85 }),
    note('D', 3, 1, 8, { velocity: 80 }),
    note('C', 3, 1, 4, { velocity: 75 }),
  ]),
  // Measure 3: E minor pocket
  measure(3, [
    note('E', 2, 1, 4, { velocity: 90 }),
    rest(1, 8),
    note('B', 2, 1, 8, { velocity: 70 }),
    rest(1, 8),
    note('E', 2, 1, 8, { velocity: 85 }),
    note('G', 2, 1, 4, { velocity: 80 }),
  ]),
  // Measure 4: F to G movement
  measure(4, [
    note('F', 2, 1, 4, { velocity: 85 }),
    note('A', 2, 1, 8, { velocity: 75 }),
    rest(1, 8),
    note('G', 2, 1, 4, { velocity: 90 }),
    note('B', 2, 1, 4, { velocity: 80 }),
  ]),
  // Measure 5: A minor deep
  measure(5, [
    note('A', 1, 1, 4, { velocity: 95 }),
    rest(1, 8),
    note('E', 2, 1, 8, { velocity: 75 }),
    note('A', 2, 1, 8, { velocity: 85 }),
    rest(1, 8),
    note('G', 2, 1, 4, { velocity: 80 }),
  ]),
  // Measure 6: D pedal
  measure(6, [
    note('D', 2, 1, 4, { velocity: 90 }),
    note('D', 2, 1, 8, { velocity: 70 }),
    rest(1, 8),
    note('F', 2, 1, 8, { velocity: 80 }),
    note('A', 2, 1, 8, { velocity: 85 }),
    note('D', 2, 1, 4, { velocity: 75 }),
  ]),
  // Measure 7: G dominant push
  measure(7, [
    note('G', 2, 1, 8, { velocity: 95 }),
    note('G', 2, 1, 8, { velocity: 85 }),
    rest(1, 8),
    note('B', 2, 1, 8, { velocity: 80 }),
    note('D', 3, 1, 4, { velocity: 90 }),
    note('G', 2, 1, 4, { velocity: 95 }),
  ]),
  // Measure 8: Resolve to C
  measure(8, [
    note('C', 2, 1, 2, { velocity: 95 }),
    rest(1, 4),
    note('G', 2, 1, 4, { velocity: 70 }),
  ]),
];

const bassTrack: Track = {
  id: genId('track'),
  name: 'Electric Bass',
  instrumentId: 'electric-bass',
  staves: [stave('bass', [voice(bassMeasures)])],
  parts: [],
  volume: 0.85,
  pan: 0,
  muted: false,
  solo: false,
};

// ============================================
// ALTO SAXOPHONE - Smooth R&B Melody
// Long tones, bluesy bends implied by note choices
// ============================================

const saxMeasures: Measure[] = [
  // Measure 1: Enter smoothly
  measure(1, [
    rest(1, 2),
    note('G', 5, 1, 4, { velocity: 75 }),
    note('E', 5, 1, 4, { velocity: 80 }),
  ]),
  // Measure 2: Bluesy phrase
  measure(2, [
    note('D', 5, 1, 2, { velocity: 85 }),
    rest(1, 8),
    note('C', 5, 1, 8, { velocity: 75 }),
    note('D', 5, 1, 4, { velocity: 80 }),
  ]),
  // Measure 3: Climb
  measure(3, [
    note('E', 5, 1, 4, { velocity: 85 }),
    note('G', 5, 1, 4, { velocity: 90 }),
    note('B', 5, 1, 2, { velocity: 85 }),
  ]),
  // Measure 4: Breathe and resolve
  measure(4, [
    note('A', 5, 1, 2, { velocity: 80 }),
    rest(1, 4),
    note('G', 5, 1, 4, { velocity: 75 }),
  ]),
  // Measure 5: Second phrase - more motion
  measure(5, [
    note('A', 5, 1, 4, { velocity: 85 }),
    note('C', 6, 1, 8, { velocity: 90 }),
    note('B', 5, 1, 8, { velocity: 85 }),
    note('G', 5, 1, 4, { velocity: 80 }),
    note('E', 5, 1, 4, { velocity: 75 }),
  ]),
  // Measure 6: Sustained
  measure(6, [
    note('F', 5, 1, 2, { velocity: 85 }),
    note('E', 5, 1, 4, { velocity: 80 }),
    note('D', 5, 1, 4, { velocity: 75 }),
  ]),
  // Measure 7: Peak
  measure(7, [
    note('G', 5, 1, 4, { velocity: 90 }),
    note('B', 5, 1, 4, { velocity: 95 }),
    note('D', 6, 1, 2, { velocity: 90 }),
  ]),
  // Measure 8: Final rest on E
  measure(8, [
    note('C', 6, 1, 4, { velocity: 85 }),
    note('G', 5, 1, 2, { velocity: 80 }),
    rest(1, 4),
  ]),
];

const saxTrack: Track = {
  id: genId('track'),
  name: 'Alto Sax',
  instrumentId: 'alto-saxophone',
  staves: [stave('treble', [voice(saxMeasures)])],
  parts: [],
  volume: 0.7,
  pan: 0.3,
  muted: false,
  solo: false,
};

// ============================================
// HARP - Subtle Color (Grand Staff)
// Occasional washes, not constant arpeggios
// ============================================

const harpTrebleMeasures: Measure[] = [
  measure(1, [rest(1, 1)]),
  measure(2, [
    rest(1, 2),
    note('E', 5, 1, 4, { velocity: 55 }),
    note('G', 5, 1, 4, { velocity: 50 }),
  ]),
  measure(3, [rest(1, 1)]),
  measure(4, [
    note('A', 5, 1, 4, { velocity: 55 }),
    note('C', 6, 1, 4, { velocity: 50 }),
    rest(1, 2),
  ]),
  measure(5, [rest(1, 1)]),
  measure(6, [
    rest(1, 4),
    note('F', 5, 1, 4, { velocity: 55 }),
    note('A', 5, 1, 4, { velocity: 50 }),
    rest(1, 4),
  ]),
  measure(7, [
    note('G', 5, 1, 4, { velocity: 60 }),
    note('B', 5, 1, 4, { velocity: 55 }),
    note('D', 6, 1, 2, { velocity: 60 }),
  ]),
  measure(8, [
    note('C', 6, 1, 2, { velocity: 55 }),
    rest(1, 2),
  ]),
];

const harpBassMeasures: Measure[] = [
  measure(1, [rest(1, 1)]),
  measure(2, [rest(1, 2), note('C', 4, 1, 2, { velocity: 45 })]),
  measure(3, [rest(1, 1)]),
  measure(4, [note('F', 3, 1, 2, { velocity: 45 }), rest(1, 2)]),
  measure(5, [rest(1, 1)]),
  measure(6, [rest(1, 4), note('D', 4, 1, 2, { velocity: 45 }), rest(1, 4)]),
  measure(7, [note('G', 3, 1, 1, { velocity: 50 })]),
  measure(8, [note('C', 4, 1, 2, { velocity: 50 }), rest(1, 2)]),
];

const harpTrack: Track = {
  id: genId('track'),
  name: 'Harp',
  instrumentId: 'harp',
  staves: [
    stave('treble', [voice(harpTrebleMeasures)]),
    stave('bass', [voice(harpBassMeasures)]),
  ],
  parts: [],
  volume: 0.4,
  pan: -0.5,
  muted: false,
  solo: false,
};

// ============================================
// CELESTA - Atmospheric Sparkle (Grand Staff)
// Very sparse, just occasional bell tones
// ============================================

const celestaTrebleMeasures: Measure[] = [
  measure(1, [rest(1, 1)]),
  measure(2, [rest(1, 1)]),
  measure(3, [
    rest(1, 2),
    note('B', 6, 1, 2, { velocity: 50 }),
  ]),
  measure(4, [rest(1, 1)]),
  measure(5, [rest(1, 1)]),
  measure(6, [
    rest(1, 4),
    note('A', 6, 1, 2, { velocity: 50 }),
    rest(1, 4),
  ]),
  measure(7, [
    rest(1, 2),
    note('D', 7, 1, 2, { velocity: 55 }),
  ]),
  measure(8, [
    note('G', 6, 1, 1, { velocity: 50 }),
  ]),
];

const celestaBassMeasures: Measure[] = [
  measure(1, [rest(1, 1)]),
  measure(2, [rest(1, 1)]),
  measure(3, [rest(1, 1)]),
  measure(4, [rest(1, 1)]),
  measure(5, [rest(1, 1)]),
  measure(6, [rest(1, 1)]),
  measure(7, [rest(1, 1)]),
  measure(8, [rest(1, 1)]),
];

const celestaTrack: Track = {
  id: genId('track'),
  name: 'Celesta',
  instrumentId: 'celesta',
  staves: [
    stave('treble', [voice(celestaTrebleMeasures)]),
    stave('bass', [voice(celestaBassMeasures)]),
  ],
  parts: [],
  volume: 0.35,
  pan: 0.5,
  muted: false,
  solo: false,
};

// ============================================
// COMPLETE COMPOSITION
// ============================================

export const newInstrumentsDemo: Composition = {
  schemaVersion: 1,
  id: genId('composition'),
  title: 'New Instruments Demo',
  composer: 'Phase 8.1',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: { fifths: 0, mode: 'major' }, // C major
  tempo: 96, // Modern groove tempo
  tracks: [guitarTrack, bassTrack, saxTrack, harpTrack, celestaTrack],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * Get a fresh copy of the new instruments demo composition.
 */
export function getNewInstrumentsDemo(): Composition {
  idCounter = 0;

  const refreshMeasures = (measures: Measure[]) =>
    measures.map((m) => ({
      ...m,
      id: genId('measure'),
      elements: m.elements.map(e => ({ ...e, id: genId(e.type) })),
    }));

  return {
    schemaVersion: 1,
    id: genId('composition'),
    title: 'New Instruments Demo',
    composer: 'Phase 8.1',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 96,
    tracks: [
      {
        id: genId('track'),
        name: 'Acoustic Guitar',
        instrumentId: 'acoustic-guitar-steel',
        staves: [{ id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(guitarMeasures) }] }],
        parts: [],
        volume: 0.75,
        pan: -0.25,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Electric Bass',
        instrumentId: 'electric-bass',
        staves: [{ id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: refreshMeasures(bassMeasures) }] }],
        parts: [],
        volume: 0.85,
        pan: 0,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Alto Sax',
        instrumentId: 'alto-saxophone',
        staves: [{ id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(saxMeasures) }] }],
        parts: [],
        volume: 0.7,
        pan: 0.3,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Harp',
        instrumentId: 'harp',
        staves: [
          { id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(harpTrebleMeasures) }] },
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: refreshMeasures(harpBassMeasures) }] },
        ],
        parts: [],
        volume: 0.4,
        pan: -0.5,
        muted: false,
        solo: false,
      },
      {
        id: genId('track'),
        name: 'Celesta',
        instrumentId: 'celesta',
        staves: [
          { id: genId('stave'), clef: 'treble', voices: [{ id: genId('voice'), measures: refreshMeasures(celestaTrebleMeasures) }] },
          { id: genId('stave'), clef: 'bass', voices: [{ id: genId('voice'), measures: refreshMeasures(celestaBassMeasures) }] },
        ],
        parts: [],
        volume: 0.35,
        pan: 0.5,
        muted: false,
        solo: false,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
