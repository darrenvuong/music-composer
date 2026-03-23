/**
 * Standardized test compositions for automated audio quality analysis.
 *
 * Each composition targets a specific musical scenario for measuring
 * different audio quality dimensions (dynamics, stereo, balance, etc.).
 *
 * Used by render-test-compositions.ts and compare-pipelines.ts.
 */

import {
  createComposition,
  createTrack,
  createMeasure,
  createNote,
  createChord,
  createRest,
  pitch,
} from '../packages/music-engine/src/factories';
import {
  WHOLE_NOTE,
  HALF_NOTE,
  QUARTER_NOTE,
  EIGHTH_NOTE,
} from '../packages/music-engine/src/duration';
import type { Composition, Note, Chord, Rest, Measure } from '../packages/types/src';

interface TestComposition {
  name: string;
  description: string;
  /** What this composition tests in audio quality analysis */
  measures: string;
  composition: Composition;
}

// --- Helper to create a scale ---
function scaleNotes(
  startStep: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B',
  startOctave: number,
  steps: { step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'; octave: number }[],
  duration = QUARTER_NOTE,
  velocity?: number,
): (Note | Rest)[] {
  const notes: (Note | Rest)[] = [
    createNote(pitch(startStep, startOctave), duration, velocity ? { velocity } : undefined),
  ];
  for (const s of steps) {
    notes.push(createNote(pitch(s.step, s.octave), duration, velocity ? { velocity } : undefined));
  }
  return notes;
}

// C major ascending + descending scale
const cMajorUp = [
  { step: 'D' as const, octave: 4 },
  { step: 'E' as const, octave: 4 },
  { step: 'F' as const, octave: 4 },
  { step: 'G' as const, octave: 4 },
  { step: 'A' as const, octave: 4 },
  { step: 'B' as const, octave: 4 },
  { step: 'C' as const, octave: 5 },
];
const cMajorDown = [
  { step: 'B' as const, octave: 4 },
  { step: 'A' as const, octave: 4 },
  { step: 'G' as const, octave: 4 },
  { step: 'F' as const, octave: 4 },
  { step: 'E' as const, octave: 4 },
  { step: 'D' as const, octave: 4 },
  { step: 'C' as const, octave: 4 },
];

// --- 1. Solo Piano Scales ---
function soloPianoScales(): Composition {
  const upNotes = scaleNotes('C', 4, cMajorUp);
  const downNotes = scaleNotes('C', 5, cMajorDown);

  return createComposition('Solo Piano Scales', {
    tempo: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('piano', 'Piano', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{
            id: 'v1',
            measures: [
              createMeasure(1, upNotes.slice(0, 4)),
              createMeasure(2, upNotes.slice(4, 8)),
              createMeasure(3, downNotes.slice(0, 4)),
              createMeasure(4, downNotes.slice(4, 8)),
            ],
          }],
        }],
      }),
    ],
  });
}

// --- 2. Solo Piano Chords (I-IV-V-I) ---
function soloPianoChords(): Composition {
  const I = createChord(
    [{ pitch: pitch('C', 4) }, { pitch: pitch('E', 4) }, { pitch: pitch('G', 4) }],
    WHOLE_NOTE,
  );
  const IV = createChord(
    [{ pitch: pitch('F', 4) }, { pitch: pitch('A', 4) }, { pitch: pitch('C', 5) }],
    WHOLE_NOTE,
  );
  const V = createChord(
    [{ pitch: pitch('G', 4) }, { pitch: pitch('B', 4) }, { pitch: pitch('D', 5) }],
    WHOLE_NOTE,
  );
  const I2 = createChord(
    [{ pitch: pitch('C', 4) }, { pitch: pitch('E', 4) }, { pitch: pitch('G', 4) }],
    WHOLE_NOTE,
  );

  return createComposition('Solo Piano Chords', {
    tempo: 80,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('piano', 'Piano', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{
            id: 'v1',
            measures: [
              createMeasure(1, [I]),
              createMeasure(2, [IV]),
              createMeasure(3, [V]),
              createMeasure(4, [I2]),
            ],
          }],
        }],
      }),
    ],
  });
}

// --- 3. Solo Piano Dynamics (pp, mp, mf, ff) ---
function soloPianoDynamics(): Composition {
  const velocities = [
    { dynamic: 'pp', velocity: 30 },
    { dynamic: 'mp', velocity: 60 },
    { dynamic: 'mf', velocity: 90 },
    { dynamic: 'ff', velocity: 120 },
  ];

  const measures: Measure[] = [];
  let measureNum = 1;
  for (const { velocity } of velocities) {
    const notes = scaleNotes('C', 4, cMajorUp.slice(0, 3), QUARTER_NOTE, velocity);
    measures.push(createMeasure(measureNum++, notes));
  }

  return createComposition('Solo Piano Dynamics', {
    tempo: 100,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('piano', 'Piano', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{ id: 'v1', measures }],
        }],
      }),
    ],
  });
}

// --- 4. Orchestral Tutti (unison melody) ---
function orchestralTutti(): Composition {
  const melody = [
    createNote(pitch('C', 4), QUARTER_NOTE),
    createNote(pitch('E', 4), QUARTER_NOTE),
    createNote(pitch('G', 4), QUARTER_NOTE),
    createNote(pitch('C', 5), QUARTER_NOTE),
    createNote(pitch('B', 4), QUARTER_NOTE),
    createNote(pitch('G', 4), QUARTER_NOTE),
    createNote(pitch('E', 4), QUARTER_NOTE),
    createNote(pitch('C', 4), QUARTER_NOTE),
  ];

  function makeTrack(instrumentId: string, name: string) {
    return createTrack(instrumentId, name, {
      staves: [{
        id: `${instrumentId}-treble`, clef: 'treble',
        voices: [{
          id: `${instrumentId}-v1`,
          measures: [
            createMeasure(1, melody.slice(0, 4).map(n =>
              createNote((n as Note).pitch, n.duration)
            )),
            createMeasure(2, melody.slice(4, 8).map(n =>
              createNote((n as Note).pitch, n.duration)
            )),
          ],
        }],
      }],
    });
  }

  return createComposition('Orchestral Tutti', {
    tempo: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      makeTrack('piano', 'Piano'),
      makeTrack('violin', 'Violin'),
      makeTrack('cello', 'Cello'),
      makeTrack('flute', 'Flute'),
      makeTrack('trumpet', 'Trumpet'),
    ],
  });
}

// --- 5. Sustained Pads ---
function sustainedPads(): Composition {
  const measures: Measure[] = [];
  const chordPitches = [
    [{ pitch: pitch('C', 3) }, { pitch: pitch('E', 3) }, { pitch: pitch('G', 3) }],
    [{ pitch: pitch('F', 3) }, { pitch: pitch('A', 3) }, { pitch: pitch('C', 4) }],
    [{ pitch: pitch('G', 3) }, { pitch: pitch('B', 3) }, { pitch: pitch('D', 4) }],
    [{ pitch: pitch('C', 3) }, { pitch: pitch('E', 3) }, { pitch: pitch('G', 3) }],
  ];

  for (let i = 0; i < 8; i++) {
    measures.push(createMeasure(i + 1, [
      createChord(chordPitches[i % 4], WHOLE_NOTE),
    ]));
  }

  return createComposition('Sustained Pads', {
    tempo: 60,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('string-ensemble-1', 'Strings', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{ id: 'v1', measures }],
        }],
      }),
    ],
  });
}

// --- 6. Staccato Passage ---
function staccatoPassage(): Composition {
  const notes: (Note | Rest)[] = [];
  const scale = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'] as const;
  for (let rep = 0; rep < 4; rep++) {
    for (const step of scale) {
      notes.push(createNote(
        pitch(step, step === 'C' && rep >= 2 ? 6 : 5),
        EIGHTH_NOTE,
        { articulations: ['staccato'] },
      ));
    }
  }

  // Split into measures of 8 eighth notes each
  const measures: Measure[] = [];
  for (let i = 0; i < notes.length; i += 8) {
    measures.push(createMeasure(measures.length + 1, notes.slice(i, i + 8)));
  }

  return createComposition('Staccato Passage', {
    tempo: 140,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('xylophone', 'Xylophone', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{ id: 'v1', measures }],
        }],
      }),
    ],
  });
}

// --- 7. Wide Dynamic Range (crescendo ppp → fff) ---
function wideDynamicRange(): Composition {
  const measures: Measure[] = [];
  // 8 measures, velocity increases from 20 to 127
  for (let i = 0; i < 8; i++) {
    const velocity = Math.round(20 + (127 - 20) * (i / 7));
    measures.push(createMeasure(i + 1, [
      createNote(pitch('C', 4), QUARTER_NOTE, { velocity }),
      createNote(pitch('E', 4), QUARTER_NOTE, { velocity }),
      createNote(pitch('G', 4), QUARTER_NOTE, { velocity }),
      createNote(pitch('C', 5), QUARTER_NOTE, { velocity }),
    ]));
  }

  const comp = createComposition('Wide Dynamic Range', {
    tempo: 100,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('piano', 'Piano', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{ id: 'v1', measures }],
        }],
      }),
    ],
  });

  comp.hairpinEvents = [{
    type: 'hairpin',
    direction: 'crescendo',
    startBeat: 0,
    endBeat: 32,
  }];

  return comp;
}

// --- 8. Stereo Test (low bass + high piccolo) ---
function stereoTest(): Composition {
  const bassMeasures: Measure[] = [];
  const piccoloMeasures: Measure[] = [];
  for (let i = 0; i < 4; i++) {
    bassMeasures.push(createMeasure(i + 1, [
      createNote(pitch('E', 2), HALF_NOTE),
      createNote(pitch('A', 2), HALF_NOTE),
    ]));
    piccoloMeasures.push(createMeasure(i + 1, [
      createNote(pitch('C', 7), QUARTER_NOTE),
      createNote(pitch('D', 7), QUARTER_NOTE),
      createNote(pitch('E', 7), QUARTER_NOTE),
      createNote(pitch('F', 7), QUARTER_NOTE),
    ]));
  }

  return createComposition('Stereo Test', {
    tempo: 100,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('acoustic-bass', 'Bass', {
        staves: [{
          id: 'bass', clef: 'bass',
          voices: [{ id: 'v1', measures: bassMeasures }],
        }],
      }),
      createTrack('piccolo', 'Piccolo', {
        staves: [{
          id: 'treble', clef: 'treble',
          voices: [{ id: 'v1', measures: piccoloMeasures }],
        }],
      }),
    ],
  });
}

// --- 9. Full Mix (multi-track) ---
function fullMix(): Composition {
  // Piano melody
  const pianoMeasures = [
    createMeasure(1, [
      createNote(pitch('E', 5), QUARTER_NOTE),
      createNote(pitch('D', 5), QUARTER_NOTE),
      createNote(pitch('C', 5), QUARTER_NOTE),
      createNote(pitch('D', 5), QUARTER_NOTE),
    ]),
    createMeasure(2, [
      createNote(pitch('E', 5), QUARTER_NOTE),
      createNote(pitch('E', 5), QUARTER_NOTE),
      createNote(pitch('E', 5), HALF_NOTE),
    ]),
    createMeasure(3, [
      createNote(pitch('D', 5), QUARTER_NOTE),
      createNote(pitch('D', 5), QUARTER_NOTE),
      createNote(pitch('D', 5), HALF_NOTE),
    ]),
    createMeasure(4, [
      createNote(pitch('E', 5), QUARTER_NOTE),
      createNote(pitch('G', 5), QUARTER_NOTE),
      createNote(pitch('G', 5), HALF_NOTE),
    ]),
  ];

  // String pad
  const stringMeasures = [1, 2, 3, 4].map(n =>
    createMeasure(n, [
      createChord(
        [{ pitch: pitch('C', 3) }, { pitch: pitch('G', 3) }],
        WHOLE_NOTE,
      ),
    ])
  );

  // Brass stabs
  const brassMeasures = [
    createMeasure(1, [
      createNote(pitch('C', 4), QUARTER_NOTE, { articulations: ['accent'] }),
      createRest(QUARTER_NOTE),
      createRest(HALF_NOTE),
    ]),
    createMeasure(2, [createRest(WHOLE_NOTE)]),
    createMeasure(3, [
      createNote(pitch('G', 4), QUARTER_NOTE, { articulations: ['accent'] }),
      createRest(QUARTER_NOTE),
      createRest(HALF_NOTE),
    ]),
    createMeasure(4, [createRest(WHOLE_NOTE)]),
  ];

  return createComposition('Full Mix', {
    tempo: 110,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      createTrack('piano', 'Piano', {
        staves: [{
          id: 'piano-treble', clef: 'treble',
          voices: [{ id: 'piano-v1', measures: pianoMeasures }],
        }],
      }),
      createTrack('string-ensemble-1', 'Strings', {
        staves: [{
          id: 'strings-treble', clef: 'treble',
          voices: [{ id: 'strings-v1', measures: stringMeasures }],
        }],
      }),
      createTrack('trumpet', 'Brass', {
        staves: [{
          id: 'brass-treble', clef: 'treble',
          voices: [{ id: 'brass-v1', measures: brassMeasures }],
        }],
      }),
    ],
  });
}

// --- Export all test compositions ---
export const ALL_TEST_COMPOSITIONS: TestComposition[] = [
  {
    name: 'solo-piano-scales',
    description: 'C major scale ascending/descending — tests basic rendering, attack, decay',
    measures: 'basic rendering, attack character, decay tail',
    composition: soloPianoScales(),
  },
  {
    name: 'solo-piano-chords',
    description: 'I-IV-V-I chord progression, whole notes — tests polyphony, stereo width',
    measures: 'polyphonic rendering, harmonic stacking, stereo image',
    composition: soloPianoChords(),
  },
  {
    name: 'solo-piano-dynamics',
    description: 'Same passage at pp/mp/mf/ff velocities — tests velocity curve, dynamic range',
    measures: 'velocity curve accuracy, dynamic range preservation',
    composition: soloPianoDynamics(),
  },
  {
    name: 'orchestral-tutti',
    description: 'Piano+violin+cello+flute+trumpet unison — tests instrument balance',
    measures: 'multi-instrument balance, spectral stacking, mixing',
    composition: orchestralTutti(),
  },
  {
    name: 'sustained-pads',
    description: 'String ensemble whole notes, 8 bars — tests reverb tail, noise floor',
    measures: 'reverb character, noise floor, spectral flatness, sustain quality',
    composition: sustainedPads(),
  },
  {
    name: 'staccato-passage',
    description: 'Rapid eighth notes on xylophone — tests attack preservation',
    measures: 'transient preservation, onset detection accuracy, crest factor',
    composition: staccatoPassage(),
  },
  {
    name: 'wide-dynamic-range',
    description: 'ppp→fff crescendo over 8 bars — tests dynamic envelope accuracy',
    measures: 'dynamic range, envelope accuracy, LUFS consistency',
    composition: wideDynamicRange(),
  },
  {
    name: 'stereo-test',
    description: 'Bass + piccolo simultaneously — tests stereo positioning',
    measures: 'stereo width, L/R correlation, pitch-based panning',
    composition: stereoTest(),
  },
  {
    name: 'full-mix',
    description: 'Multi-track with piano, strings, brass — tests complete pipeline',
    measures: 'full pipeline: mixing, LUFS normalization, EQ, reverb, loudness',
    composition: fullMix(),
  },
];
