import type { Pitch, Duration, Dynamic, ArticulationType, PedalEvent } from 'types';

// Element can be a single note or a chord (multiple pitches)
export interface DemoElement {
  pitches: Pitch[];  // Single pitch for note, multiple for chord
  duration: Duration;
  velocity?: number;  // MIDI 0-127
  dynamic?: Dynamic;  // Visual marking
  articulations?: ArticulationType[];  // Stacking allowed
  startBeat?: number;  // Absolute start time in beats (for MIDI timing)
}

// Helper to create single notes
const n = (step: Pitch['step'], octave: number, dur: number = 4, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: dur },
});

// Half note
const h = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: 2 },
});

// Whole note (exported for use by other demos)
export const w = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: 1 },
});

// Eighth note
const e = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: 8 },
});

// Chord helpers - create chords with multiple pitches
const chord = (pitches: [Pitch['step'], number, Pitch['alter']?][], dur: number = 4): DemoElement => ({
  pitches: pitches.map(([step, octave, alter = 0]) => ({ step, octave, alter })),
  duration: { numerator: 1, denominator: dur },
});

// Half chord
const hChord = (pitches: [Pitch['step'], number, Pitch['alter']?][]): DemoElement => ({
  pitches: pitches.map(([step, octave, alter = 0]) => ({ step, octave, alter })),
  duration: { numerator: 1, denominator: 2 },
});

// Whole chord
const wChord = (pitches: [Pitch['step'], number, Pitch['alter']?][]): DemoElement => ({
  pitches: pitches.map(([step, octave, alter = 0]) => ({ step, octave, alter })),
  duration: { numerator: 1, denominator: 1 },
});

// Eighth chord
const eChord = (pitches: [Pitch['step'], number, Pitch['alter']?][]): DemoElement => ({
  pitches: pitches.map(([step, octave, alter = 0]) => ({ step, octave, alter })),
  duration: { numerator: 1, denominator: 8 },
});

// Velocity/dynamics/articulation wrappers (exported for use by other demos)
export const vel = (v: number, el: DemoElement): DemoElement => ({ ...el, velocity: v });
const dyn = (d: Dynamic, el: DemoElement): DemoElement => ({ ...el, dynamic: d });
export const art = (a: ArticulationType[], el: DemoElement): DemoElement => ({ ...el, articulations: a });

// Duration helper for MIDI transcriptions
const d = (num: number, denom: number): Duration => ({ numerator: num, denominator: denom });

// Note helper for MIDI transcriptions (takes pitch object)
const nPitch = (pitch: Pitch, duration: Duration): DemoElement => ({
  pitches: [pitch],
  duration,
});

// Chord helper for MIDI transcriptions (takes multiple pitches)
const chPitch = (pitches: Pitch[], duration: Duration): DemoElement => ({
  pitches,
  duration,
});

// StartBeat wrapper for MIDI timing
const sb = (startBeat: number, el: DemoElement): DemoElement => ({ ...el, startBeat });

/**
 * Interstellar Main Theme by Hans Zimmer
 * Accurately transcribed from MIDI - 354 events, 53 measures
 * 4/4 time, tempo 100 BPM
 *
 * NOTE: Original MIDI has uniform velocity (80) - no per-note dynamics captured.
 * Dynamics (pp/p/mp/mf/f) added based on musical phrase structure.
 */
export const INTERSTELLAR_THEME: DemoElement[] = [
  // M1-2: Opening arpeggio - very soft
  dyn('pp', e('B', 3)), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  // M3-4: First chord entry
  dyn('p', eChord([['E', 3], ['B', 3]])), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  eChord([['F', 3, 1], ['B', 3]]), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  e('B', 3), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3),
  // M5-6: Melodic development
  eChord([['E', 3], ['B', 3]]), e('G', 3), eChord([['F', 3, 1], ['B', 3]]), e('G', 3),
  eChord([['G', 3], ['B', 3]]), e('G', 3), eChord([['F', 3, 1], ['B', 3]]), e('G', 3),
  eChord([['E', 3], ['B', 3]]), e('G', 3), eChord([['F', 3, 1], ['B', 3]]), e('G', 3),
  // M7-8: Building
  eChord([['G', 3], ['B', 3]]), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3),
  eChord([['F', 3, 1], ['B', 3]]), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3),
  // M9-10: New harmonic area
  dyn('mp', eChord([['C', 3], ['G', 3]])), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['C', 3], ['G', 3]]), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  // M11-12
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  // M13-14
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  // M15-20: First climax - sustained chords
  dyn('f', chord([['C', 3], ['E', 3], ['G', 3]])), h('B', 3), chord([['C', 3], ['E', 3], ['G', 3]]),
  h('B', 3), chord([['D', 3], ['F', 3, 1], ['G', 3]]), h('B', 3),
  chord([['D', 3], ['F', 3, 1], ['G', 3]]), h('B', 3), chord([['E', 3], ['G', 3]]), h('B', 3),
  chord([['E', 3], ['G', 3]]), h('B', 3), chord([['D', 3], ['F', 3, 1], ['A', 3]]), h('B', 3),
  chord([['D', 3], ['F', 3, 1], ['A', 3]]), h('B', 3),
  // M21-22: Return to arpeggio
  dyn('p', eChord([['E', 3], ['B', 3]])), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  // M23-24
  eChord([['E', 3], ['B', 3]]), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  eChord([['F', 3, 1], ['B', 3]]), e('G', 3), e('B', 3), e('G', 3), e('B', 3), e('G', 3),
  e('B', 3), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3),
  // M25-26
  eChord([['E', 3], ['B', 3]]), e('G', 3), eChord([['F', 3, 1], ['B', 3]]), e('G', 3),
  eChord([['G', 3], ['B', 3]]), e('G', 3), eChord([['F', 3, 1], ['B', 3]]), e('G', 3),
  eChord([['E', 3], ['B', 3]]), e('G', 3), eChord([['F', 3, 1], ['B', 3]]), e('G', 3),
  // M27-28
  eChord([['G', 3], ['B', 3]]), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3),
  eChord([['F', 3, 1], ['B', 3]]), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3), e('B', 3), e('A', 3),
  // M29-30: Development section
  dyn('mf', eChord([['C', 3], ['G', 3]])), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['C', 3], ['G', 3]]), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  // M31-32
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  // M33-34
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  // M35-36
  eChord([['C', 3], ['G', 3]]), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['C', 3], ['G', 3]]), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  // M37-38
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  // M39-40
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  eChord([['D', 3], ['A', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('A', 3), e('F', 3, 1),
  // M41-46: Second climax
  dyn('f', chord([['C', 3], ['E', 3], ['G', 3]])), h('B', 3), chord([['C', 3], ['E', 3], ['G', 3]]),
  h('B', 3), chord([['D', 3], ['F', 3, 1], ['G', 3]]), h('B', 3),
  chord([['D', 3], ['F', 3, 1], ['G', 3]]), h('B', 3), chord([['E', 3], ['G', 3]]), h('B', 3),
  chord([['E', 3], ['G', 3]]), h('B', 3), chord([['D', 3], ['F', 3, 1], ['A', 3]]), h('B', 3),
  chord([['D', 3], ['F', 3, 1], ['A', 3]]), h('B', 3),
  // M47-48: Resolution
  dyn('mf', eChord([['C', 3], ['G', 3]])), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['C', 3], ['G', 3]]), e('E', 3), e('B', 3), e('E', 3), e('G', 3), e('E', 3),
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  // M49-50
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  eChord([['E', 3], ['G', 3]]), e('G', 3), e('B', 3), e('G', 3), e('G', 3), e('G', 3),
  // M51-52
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  eChord([['D', 3], ['G', 3]]), e('F', 3, 1), e('B', 3), e('F', 3, 1), e('G', 3), e('F', 3, 1),
  // M53: Final chord - diminuendo
  dyn('p', hChord([['C', 3], ['E', 3], ['G', 3]])), hChord([['E', 2], ['B', 2], ['E', 3]]),
];

/**
 * Jay Chou - "青花瓷" (Blue and White Porcelain)
 * With chord accompaniment - Em/G tonality
 * 4/4 time
 */
export const JAY_CHOU_QINGHUACI: DemoElement[] = [
  // Intro with Em chord (measures 1-4)
  chord([['E', 3], ['B', 3], ['E', 4]]), n('D', 5), n('B', 4), n('A', 4),
  hChord([['G', 3], ['D', 4], ['G', 4]]), n('A', 4), n('B', 4),
  chord([['E', 3], ['B', 3], ['E', 4]]), n('D', 5), n('B', 4), n('G', 4),
  wChord([['A', 3], ['E', 4], ['A', 4]]),

  // Verse 1 with chord accompaniment (measures 5-8)
  chord([['G', 3], ['D', 4], ['B', 4]]), n('B', 4), n('D', 5), n('E', 5),
  hChord([['E', 3], ['B', 3], ['E', 4]]), n('D', 5), n('B', 4),
  chord([['D', 3], ['A', 3], ['D', 4]]), n('B', 4), n('D', 5), n('B', 4),
  wChord([['G', 3], ['D', 4], ['G', 4]]),

  // Verse continues (measures 9-12)
  chord([['G', 3], ['D', 4], ['B', 4]]), n('B', 4), n('D', 5), n('E', 5),
  chord([['E', 3], ['B', 3], ['E', 4]]), n('G', 5), n('E', 5), n('D', 5),
  chord([['D', 3], ['A', 3], ['D', 4]]), n('A', 4), n('G', 4), n('A', 4),
  wChord([['E', 3], ['B', 3], ['B', 4]]),

  // Pre-chorus (measures 13-16)
  chord([['C', 4], ['E', 4], ['G', 4]]), n('E', 5), n('G', 5), n('A', 5),
  hChord([['G', 3], ['D', 4], ['G', 4]]), n('E', 5), n('D', 5),
  chord([['D', 3], ['A', 3], ['D', 4]]), n('D', 5), n('E', 5), n('D', 5),
  wChord([['E', 3], ['B', 3], ['B', 4]]),

  // Chorus: "天青色等烟雨" with full chords (measures 17-20)
  hChord([['G', 3], ['D', 4], ['G', 4], ['B', 5]]), hChord([['G', 3], ['D', 4], ['G', 4], ['A', 5]]),
  hChord([['D', 3], ['A', 3], ['D', 4], ['A', 5]]), hChord([['D', 3], ['A', 3], ['F', 4, 1], ['G', 5]]),
  hChord([['E', 3], ['B', 3], ['E', 4], ['G', 5]]), hChord([['E', 3], ['B', 3], ['E', 4], ['E', 5]]),
  wChord([['G', 3], ['D', 4], ['G', 4], ['G', 5]]),

  // Chorus continues (measures 21-24)
  hChord([['G', 3], ['D', 4], ['G', 4], ['B', 5]]), hChord([['G', 3], ['D', 4], ['G', 4], ['A', 5]]),
  chord([['D', 3], ['A', 3], ['D', 4], ['A', 5]]), chord([['D', 3], ['A', 3], ['D', 4], ['B', 5]]),
  chord([['D', 3], ['A', 3], ['D', 4], ['D', 6]]), chord([['D', 3], ['A', 3], ['D', 4], ['B', 5]]),
  wChord([['A', 3], ['E', 4], ['A', 4], ['A', 5]]),

  // "而我在等你" section (measures 25-28)
  hChord([['G', 3], ['D', 4], ['B', 5]]), hChord([['G', 3], ['D', 4], ['G', 5]]),
  hChord([['E', 3], ['B', 3], ['G', 5]]), hChord([['E', 3], ['B', 3], ['E', 5]]),
  hChord([['C', 4], ['E', 4], ['E', 5]]), hChord([['C', 4], ['E', 4], ['G', 5]]),
  wChord([['G', 3], ['D', 4], ['G', 4]]),

  // Bridge with arpeggiated feel (measures 29-32)
  e('G', 5), e('A', 5), e('B', 5), e('A', 5), chord([['E', 3], ['B', 3], ['G', 5]]), chord([['E', 3], ['B', 3], ['E', 5]]),
  e('G', 5), e('E', 5), e('D', 5), e('B', 4), hChord([['D', 3], ['A', 3], ['A', 4]]),
  chord([['G', 3], ['D', 4], ['G', 5]]), chord([['G', 3], ['D', 4], ['E', 5]]), chord([['G', 3], ['D', 4], ['D', 5]]), chord([['G', 3], ['D', 4], ['B', 4]]),
  wChord([['E', 3], ['B', 3], ['E', 4]]),

  // Final chorus reprise (measures 33-36)
  hChord([['G', 3], ['D', 4], ['G', 4], ['B', 5]]), hChord([['G', 3], ['D', 4], ['G', 4], ['A', 5]]),
  hChord([['D', 3], ['A', 3], ['D', 4], ['G', 5]]), hChord([['D', 3], ['A', 3], ['D', 4], ['E', 5]]),
  hChord([['E', 3], ['B', 3], ['E', 4], ['D', 5]]), hChord([['E', 3], ['B', 3], ['E', 4], ['E', 5]]),
  wChord([['G', 3], ['D', 4], ['B', 4], ['G', 5]]),

  // Ending (measures 37-40)
  chord([['E', 3], ['B', 3], ['E', 5]]), chord([['E', 3], ['B', 3], ['D', 5]]), chord([['E', 3], ['B', 3], ['B', 4]]), chord([['E', 3], ['B', 3], ['A', 4]]),
  hChord([['G', 3], ['D', 4], ['G', 4]]), chord([['G', 3], ['D', 4], ['A', 4]]), chord([['G', 3], ['D', 4], ['B', 4]]),
  hChord([['E', 3], ['B', 3], ['E', 5]]), hChord([['D', 3], ['A', 3], ['D', 5]]),
  wChord([['G', 3], ['D', 4], ['G', 4]]),
];

/**
 * Happy Birthday - traditional melody
 * Key of C major, 3/4 time
 * Simple and universally known - good sanity check
 *
 * Melody: G G A G C B | G G A G D C | G G G' E C B A | F F E C D C
 */
export const HAPPY_BIRTHDAY: DemoElement[] = [
  // "Hap-py birth-day to you" (line 1)
  e('G', 4), e('G', 4), n('A', 4),  // "Hap-py birth-"
  n('G', 4), n('C', 5), h('B', 4),  // "-day to you"

  // "Hap-py birth-day to you" (line 2)
  e('G', 4), e('G', 4), n('A', 4),  // "Hap-py birth-"
  n('G', 4), n('D', 5), h('C', 5),  // "-day to you"

  // "Hap-py birth-day dear ___" (line 3)
  e('G', 4), e('G', 4), n('G', 5),  // "Hap-py birth-"
  n('E', 5), n('C', 5), n('B', 4),  // "-day dear"
  h('A', 4), n('A', 4),             // "[name]"

  // "Hap-py birth-day to you" (line 4 - final)
  e('F', 5), e('F', 5), n('E', 5),  // "Hap-py birth-"
  n('C', 5), n('D', 5), h('C', 5),  // "-day to you"
];

/**
 * YOU CAN BECOME A HERO - My Hero Academia
 * Piano arrangement by Kenzie Smith, composed by Yuki Hayashi
 * 751 notes transcribed from MIDI
 *
 * Now with startBeat timing for polyphonic playback and sustain pedal events
 */
export const YOU_CAN_BECOME_A_HERO: DemoElement[] = [
  sb(4.646, vel(71, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 32)))),
  sb(6.458, vel(59, nPitch({ step: 'B', octave: 5, alter: 0 }, d(3, 16)))),
  sb(7.094, vel(71, nPitch({ step: 'C', octave: 6, alter: 0 }, d(1, 8)))),
  sb(7.688, vel(69, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 16)))),
  sb(8.438, vel(43, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'C', octave: 5, alter: 0 }, { step: 'F', octave: 4, alter: 0 }], d(1, 32)))),
  sb(10.865, vel(64, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 32)))),
  sb(13.198, vel(77, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 32)))),
  sb(14.667, vel(46, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 4, alter: 0 }], d(1, 32)))),
  sb(16.823, vel(64, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 32)))),
  sb(19.021, vel(72, nPitch({ step: 'G', octave: 5, alter: 0 }, d(3, 32)))),
  sb(19.562, vel(69, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 16)))),
  sb(20.177, vel(55, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'E', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 0 }], d(1, 32)))),
  sb(22.375, vel(61, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 2)))),
  sb(24.344, vel(79, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 32)))),
  sb(24.969, vel(74, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 32)))),
  sb(25.479, vel(40, chPitch([{ step: 'B', octave: 4, alter: 0 }, { step: 'E', octave: 4, alter: 0 }], d(1, 32)))),
  sb(27.833, vel(43, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 32)))),
  sb(29.927, vel(78, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 8)))),
  sb(30.490, vel(77, nPitch({ step: 'E', octave: 6, alter: 0 }, d(1, 32)))),
  sb(31.094, vel(57, chPitch([{ step: 'E', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'F', octave: 4, alter: 0 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(33.260, vel(67, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 32)))),
  sb(35.562, vel(84, nPitch({ step: 'E', octave: 6, alter: 0 }, d(1, 16)))),
  sb(36.146, vel(82, nPitch({ step: 'C', octave: 6, alter: 0 }, d(1, 32)))),
  sb(36.688, vel(46, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(37.750, vel(82, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 16)))),
  sb(38.302, vel(79, nPitch({ step: 'B', octave: 5, alter: 0 }, d(3, 8)))),
  sb(38.844, vel(65, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(39.906, vel(79, nPitch({ step: 'G', octave: 5, alter: 0 }, d(3, 32)))),
  sb(40.438, vel(64, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 32)))),
  sb(41.042, vel(52, chPitch([{ step: 'E', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 0 }, { step: 'C', octave: 6, alter: 0 }], d(1, 32)))),
  sb(43.188, vel(34, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 32)))),
  sb(43.354, vel(66, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 32)))),
  sb(43.479, vel(67, chPitch([{ step: 'G', octave: 6, alter: 0 }, { step: 'B', octave: 4, alter: 0 }], d(1, 8)))),
  sb(44.583, vel(68, nPitch({ step: 'F', octave: 6, alter: 0 }, d(1, 16)))),
  sb(45.156, vel(81, chPitch([{ step: 'E', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }], d(1, 32)))),
  sb(45.698, vel(43, nPitch({ step: 'C', octave: 5, alter: 0 }, d(1, 32)))),
  sb(47.740, vel(83, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 32)))),
  sb(49.656, vel(57, chPitch([{ step: 'B', octave: 4, alter: 0 }, { step: 'B', octave: 5, alter: 0 }], d(1, 32)))),
  sb(50.490, vel(78, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(51.156, vel(76, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(51.823, vel(75, chPitch([{ step: 'F', octave: 3, alter: 0 }, { step: 'C', octave: 5, alter: 0 }, { step: 'C', octave: 6, alter: 0 }], d(1, 32)))),
  sb(52.479, vel(48, nPitch({ step: 'C', octave: 4, alter: 0 }, d(3, 32)))),
  sb(53.021, vel(46, nPitch({ step: 'F', octave: 4, alter: 0 }, d(1, 8)))),
  sb(53.552, vel(74, chPitch([{ step: 'A', octave: 4, alter: 0 }, { step: 'B', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(55.531, vel(97, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 8)))),
  sb(56.677, vel(80, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'G', octave: 3, alter: 0 }], d(3, 16)))),
  sb(57.365, vel(40, nPitch({ step: 'D', octave: 4, alter: 0 }, d(1, 32)))),
  sb(57.917, vel(44, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 2)))),
  sb(58.438, vel(74, chPitch([{ step: 'B', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(60.375, vel(92, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 32)))),
  sb(60.917, vel(77, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 8)))),
  sb(61.479, vel(73, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'E', octave: 5, alter: 0 }, { step: 'A', octave: 3, alter: 0 }], d(3, 16)))),
  sb(62.615, vel(22, chPitch([{ step: 'A', octave: 4, alter: 0 }, { step: 'E', octave: 4, alter: 0 }], d(1, 32)))),
  sb(63.188, vel(71, chPitch([{ step: 'B', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(65.083, vel(97, nPitch({ step: 'D', octave: 6, alter: 0 }, d(3, 32)))),
  sb(65.656, vel(94, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 8)))),
  sb(66.188, vel(46, nPitch({ step: 'E', octave: 3, alter: 0 }, d(1, 32)))),
  sb(66.802, vel(36, nPitch({ step: 'B', octave: 3, alter: 0 }, d(1, 32)))),
  sb(67.344, vel(41, nPitch({ step: 'E', octave: 4, alter: 0 }, d(1, 32)))),
  sb(67.885, vel(64, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'C', octave: 5, alter: 0 }], d(1, 16)))),
  sb(70.021, vel(27, nPitch({ step: 'D', octave: 6, alter: 0 }, d(3, 32)))),
  sb(70.427, vel(95, nPitch({ step: 'E', octave: 6, alter: 0 }, d(1, 16)))),
  sb(71.000, vel(90, chPitch([{ step: 'E', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'F', octave: 3, alter: 0 }], d(1, 4)))),
  sb(71.583, vel(46, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 32)))),
  sb(72.156, vel(31, nPitch({ step: 'F', octave: 4, alter: 0 }, d(3, 4)))),
  sb(72.708, vel(79, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 2)))),
  sb(74.708, vel(101, nPitch({ step: 'E', octave: 6, alter: 0 }, d(1, 32)))),
  sb(75.260, vel(97, nPitch({ step: 'C', octave: 6, alter: 0 }, d(1, 32)))),
  sb(75.812, vel(68, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(76.375, vel(50, nPitch({ step: 'D', octave: 4, alter: 0 }, d(3, 32)))),
  sb(76.917, vel(67, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'G', octave: 4, alter: 0 }], d(1, 8)))),
  sb(77.448, vel(71, chPitch([{ step: 'B', octave: 5, alter: 0 }, { step: 'B', octave: 4, alter: 0 }], d(1, 8)))),
  sb(78.000, vel(77, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(79.042, vel(92, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 8)))),
  sb(79.583, vel(87, nPitch({ step: 'B', octave: 5, alter: 0 }, d(1, 16)))),
  sb(80.104, vel(70, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'C', octave: 5, alter: 0 }, { step: 'A', octave: 3, alter: 0 }], d(1, 32)))),
  sb(80.688, vel(42, nPitch({ step: 'E', octave: 4, alter: 0 }, d(3, 16)))),
  sb(81.240, vel(51, nPitch({ step: 'A', octave: 4, alter: 0 }, d(1, 16)))),
  sb(82.083, vel(48, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 32)))),
  sb(82.229, vel(74, nPitch({ step: 'C', octave: 6, alter: 0 }, d(1, 32)))),
  sb(82.365, vel(84, chPitch([{ step: 'B', octave: 3, alter: 0 }, { step: 'G', octave: 6, alter: 0 }], d(1, 8)))),
  sb(82.927, vel(44, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(83.438, vel(70, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'B', octave: 4, alter: 0 }, { step: 'F', octave: 5, alter: 0 }], d(1, 32)))),
  sb(83.990, vel(91, chPitch([{ step: 'E', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'E', octave: 5, alter: 0 }], d(1, 4)))),
  sb(84.521, vel(64, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 32)))),
  sb(85.104, vel(54, nPitch({ step: 'E', octave: 4, alter: 0 }, d(3, 16)))),
  sb(85.677, vel(60, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(86.229, vel(91, chPitch([{ step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 0 }], d(1, 32)))),
  sb(87.802, vel(91, chPitch([{ step: 'B', octave: 4, alter: 0 }, { step: 'B', octave: 3, alter: 0 }], d(1, 32)))),
  sb(88.573, vel(89, chPitch([{ step: 'C', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 32)))),
  sb(89.229, vel(97, chPitch([{ step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 0 }], d(1, 32)))),
  sb(89.729, vel(83, nPitch({ step: 'F', octave: 2, alter: 0 }, d(1, 32)))),
  sb(89.979, vel(99, chPitch([{ step: 'C', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 32)))),
  sb(90.615, vel(64, nPitch({ step: 'C', octave: 3, alter: 0 }, d(1, 8)))),
  sb(91.177, vel(72, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(91.688, vel(90, chPitch([{ step: 'B', octave: 4, alter: 0 }, { step: 'G', octave: 4, alter: 0 }, { step: 'A', octave: 3, alter: 0 }], d(1, 32)))),
  sb(92.229, vel(74, nPitch({ step: 'C', octave: 4, alter: 0 }, d(3, 16)))),
  sb(92.750, vel(85, nPitch({ step: 'D', octave: 4, alter: 0 }, d(1, 32)))),
  sb(93.302, vel(102, nPitch({ step: 'D', octave: 5, alter: 0 }, d(3, 32)))),
  sb(93.812, vel(103, nPitch({ step: 'B', octave: 4, alter: 0 }, d(1, 32)))),
  sb(94.385, vel(92, chPitch([{ step: 'C', octave: 5, alter: 0 }, { step: 'E', octave: 4, alter: 0 }, { step: 'G', octave: 2, alter: 0 }], d(3, 16)))),
  sb(94.938, vel(71, nPitch({ step: 'D', octave: 3, alter: 0 }, d(1, 32)))),
  sb(95.458, vel(75, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 8)))),
  sb(96.010, vel(100, chPitch([{ step: 'B', octave: 4, alter: 0 }, { step: 'D', octave: 4, alter: 0 }], d(1, 32)))),
  sb(97.052, vel(60, nPitch({ step: 'G', octave: 3, alter: 0 }, d(3, 32)))),
  sb(97.604, vel(99, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(98.115, vel(95, nPitch({ step: 'B', octave: 4, alter: 0 }, d(1, 8)))),
  sb(98.625, vel(94, chPitch([{ step: 'C', octave: 5, alter: 0 }, { step: 'A', octave: 2, alter: 0 }, { step: 'E', octave: 4, alter: 0 }], d(1, 32)))),
  sb(99.156, vel(74, nPitch({ step: 'E', octave: 3, alter: 0 }, d(1, 32)))),
  sb(99.688, vel(70, nPitch({ step: 'A', octave: 3, alter: 0 }, d(1, 32)))),
  sb(100.417, vel(71, nPitch({ step: 'D', octave: 4, alter: 0 }, d(1, 32)))),
  sb(100.562, vel(84, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 8)))),
  sb(100.698, vel(98, chPitch([{ step: 'B', octave: 2, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(3, 16)))),
  sb(101.229, vel(83, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(101.719, vel(86, nPitch({ step: 'B', octave: 3, alter: 0 }, d(1, 32)))),
  sb(102.177, vel(96, nPitch({ step: 'C', octave: 5, alter: 0 }, d(3, 32)))),
  sb(102.448, vel(104, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 16)))),
  sb(102.698, vel(98, chPitch([{ step: 'E', octave: 5, alter: 0 }, { step: 'G', octave: 4, alter: 0 }, { step: 'C', octave: 3, alter: 0 }], d(1, 32)))),
  sb(103.219, vel(80, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 8)))),
  sb(103.719, vel(76, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 32)))),
  sb(104.219, vel(75, nPitch({ step: 'E', octave: 4, alter: 0 }, d(1, 32)))),
  sb(104.729, vel(99, chPitch([{ step: 'F', octave: 5, alter: 0 }, { step: 'F', octave: 4, alter: 0 }], d(1, 16)))),
  sb(105.250, vel(105, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 4, alter: 0 }], d(3, 32)))),
  sb(106.792, vel(87, nPitch({ step: 'D', octave: 2, alter: 0 }, d(1, 32)))),
  sb(107.042, vel(104, chPitch([{ step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 0 }, { step: 'F', octave: 4, alter: 0 }], d(1, 32)))),
  sb(107.594, vel(73, nPitch({ step: 'A', octave: 2, alter: 0 }, d(1, 8)))),
  sb(108.094, vel(84, nPitch({ step: 'D', octave: 3, alter: 0 }, d(1, 16)))),
  sb(108.583, vel(84, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(109.094, vel(88, nPitch({ step: 'A', octave: 3, alter: 0 }, d(1, 32)))),
  sb(109.573, vel(85, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 32)))),
  sb(110.073, vel(98, chPitch([{ step: 'A', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 0 }, { step: 'D', octave: 3, alter: 0 }], d(1, 32)))),
  sb(110.875, vel(91, nPitch({ step: 'E', octave: 2, alter: 0 }, d(1, 32)))),
  sb(111.104, vel(104, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'B', octave: 4, alter: 0 }, { step: 'G', octave: 4, alter: 0 }], d(1, 8)))),
  sb(111.604, vel(72, nPitch({ step: 'B', octave: 2, alter: 0 }, d(1, 8)))),
  sb(112.135, vel(78, nPitch({ step: 'E', octave: 3, alter: 0 }, d(3, 32)))),
  sb(112.615, vel(98, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'E', octave: 5, alter: 0 }, { step: 'C', octave: 5, alter: 0 }, { step: 'G', octave: 3, alter: 0 }], d(3, 32)))),
  sb(113.135, vel(82, nPitch({ step: 'B', octave: 3, alter: 0 }, d(3, 32)))),
  sb(113.635, vel(92, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(114.146, vel(98, chPitch([{ step: 'E', octave: 3, alter: 0 }, { step: 'B', octave: 5, alter: 0 }, { step: 'B', octave: 4, alter: 0 }], d(1, 32)))),
  sb(114.646, vel(99, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(115.062, vel(94, nPitch({ step: 'F', octave: 2, alter: 0 }, d(1, 32)))),
  sb(115.219, vel(105, chPitch([{ step: 'A', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 0 }], d(1, 8)))),
  sb(115.688, vel(78, nPitch({ step: 'C', octave: 3, alter: 0 }, d(3, 32)))),
  sb(116.146, vel(86, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(116.615, vel(102, chPitch([{ step: 'B', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'B', octave: 4, alter: 0 }, { step: 'A', octave: 3, alter: 0 }], d(3, 32)))),
  sb(117.146, vel(85, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 8)))),
  sb(117.646, vel(81, nPitch({ step: 'A', octave: 3, alter: 0 }, d(1, 32)))),
  sb(118.135, vel(102, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'C', octave: 5, alter: 0 }, { step: 'E', octave: 5, alter: 0 }, { step: 'F', octave: 3, alter: 0 }], d(1, 32)))),
  sb(118.927, vel(78, nPitch({ step: 'G', octave: 1, alter: 0 }, d(1, 32)))),
  sb(119.135, vel(109, chPitch([{ step: 'G', octave: 2, alter: 0 }, { step: 'B', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'B', octave: 4, alter: 0 }], d(1, 16)))),
  sb(119.698, vel(90, nPitch({ step: 'D', octave: 3, alter: 0 }, d(3, 32)))),
  sb(120.177, vel(93, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 16)))),
  sb(120.656, vel(108, chPitch([{ step: 'C', octave: 6, alter: 0 }, { step: 'E', octave: 5, alter: 0 }, { step: 'C', octave: 5, alter: 0 }, { step: 'B', octave: 3, alter: 0 }], d(1, 32)))),
  sb(121.167, vel(93, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 16)))),
  sb(121.844, vel(15, nPitch({ step: 'D', octave: 3, alter: 0 }, d(1, 16)))),
  sb(122.156, vel(105, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 0 }], d(1, 16)))),
  sb(122.260, vel(33, nPitch({ step: 'D', octave: 6, alter: 0 }, d(1, 32)))),
  sb(122.688, vel(93, nPitch({ step: 'D', octave: 3, alter: 0 }, d(1, 32)))),
  sb(123.229, vel(114, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 6, alter: 0 }, { step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 1, alter: 1 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(123.802, vel(85, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 16)))),
  sb(124.302, vel(103, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(124.781, vel(112, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 32)))),
  sb(125.281, vel(106, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(125.781, vel(103, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 32)))),
  sb(126.271, vel(98, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'D', octave: 6, alter: 1 }], d(3, 32)))),
  sb(126.792, vel(97, nPitch({ step: 'D', octave: 3, alter: 1 }, d(1, 32)))),
  sb(127.323, vel(117, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 1, alter: 1 }], d(1, 32)))),
  sb(127.844, vel(90, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 32)))),
  sb(128.344, vel(99, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(128.844, vel(104, chPitch([{ step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 16)))),
  sb(129.365, vel(104, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(129.896, vel(98, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(130.448, vel(120, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 2, alter: 1 }], d(1, 16)))),
  sb(131.094, vel(122, nPitch({ step: 'A', octave: 2, alter: 1 }, d(1, 32)))),
  sb(131.906, vel(108, chPitch([{ step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 1, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(132.562, vel(96, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 16)))),
  sb(133.073, vel(104, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(133.625, vel(107, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'F', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 1 }], d(1, 16)))),
  sb(134.198, vel(95, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(134.667, vel(102, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 32)))),
  sb(135.167, vel(78, chPitch([{ step: 'F', octave: 5, alter: 0 }, { step: 'G', octave: 3, alter: 1 }, { step: 'F', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(135.698, vel(102, nPitch({ step: 'D', octave: 3, alter: 1 }, d(1, 32)))),
  sb(136.198, vel(98, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'A', octave: 2, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'A', octave: 1, alter: 1 }, { step: 'D', octave: 6, alter: 1 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(136.760, vel(94, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 16)))),
  sb(137.260, vel(102, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(137.740, vel(114, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 0 }], d(1, 32)))),
  sb(138.229, vel(102, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(138.708, vel(95, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(139.188, vel(91, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 4, alter: 1 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(139.708, vel(64, chPitch([{ step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 6, alter: 0 }], d(1, 32)))),
  sb(140.177, vel(103, chPitch([{ step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 0 }, { step: 'C', octave: 2, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 16)))),
  sb(140.677, vel(90, nPitch({ step: 'C', octave: 3, alter: 0 }, d(1, 32)))),
  sb(141.240, vel(91, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 16)))),
  sb(141.708, vel(111, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 16)))),
  sb(142.198, vel(98, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 16)))),
  sb(142.708, vel(97, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 16)))),
  sb(143.188, vel(110, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'G', octave: 3, alter: 0 }], d(1, 32)))),
  sb(143.698, vel(115, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(3, 16)))),
  sb(144.188, vel(111, chPitch([{ step: 'D', octave: 2, alter: 0 }, { step: 'G', octave: 1, alter: 0 }], d(3, 32)))),
  sb(144.688, vel(81, nPitch({ step: 'G', octave: 2, alter: 0 }, d(1, 32)))),
  sb(145.219, vel(98, nPitch({ step: 'D', octave: 3, alter: 0 }, d(3, 32)))),
  sb(145.688, vel(111, chPitch([{ step: 'A', octave: 5, alter: 1 }, { step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 1 }, { step: 'G', octave: 3, alter: 0 }], d(1, 32)))),
  sb(146.188, vel(102, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(146.656, vel(99, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 16)))),
  sb(147.156, vel(113, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'D', octave: 3, alter: 0 }], d(1, 32)))),
  sb(147.646, vel(82, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 0 }, { step: 'G', octave: 6, alter: 0 }], d(1, 32)))),
  sb(148.167, vel(117, chPitch([{ step: 'G', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 1, alter: 1 }], d(1, 32)))),
  sb(148.688, vel(91, nPitch({ step: 'D', octave: 3, alter: 1 }, d(1, 32)))),
  sb(149.208, vel(99, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(149.708, vel(97, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'D', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(150.188, vel(97, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(150.688, vel(99, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 32)))),
  sb(151.188, vel(84, chPitch([{ step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 6, alter: 0 }], d(1, 32)))),
  sb(151.823, vel(34, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(152.198, vel(91, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 1, alter: 1 }, { step: 'G', octave: 2, alter: 1 }], d(1, 32)))),
  sb(152.688, vel(94, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(153.167, vel(110, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 3, alter: 1 }], d(1, 16)))),
  sb(153.667, vel(111, chPitch([{ step: 'D', octave: 4, alter: 0 }, { step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(154.135, vel(104, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(154.635, vel(104, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 16)))),
  sb(155.104, vel(113, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 4, alter: 1 }], d(1, 32)))),
  sb(155.219, vel(36, nPitch({ step: 'A', octave: 5, alter: 1 }, d(1, 32)))),
  sb(155.604, vel(108, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(156.094, vel(99, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 2, alter: 0 }, { step: 'C', octave: 3, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(156.615, vel(98, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 8)))),
  sb(157.115, vel(98, nPitch({ step: 'C', octave: 4, alter: 0 }, d(3, 32)))),
  sb(157.573, vel(85, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(157.844, vel(105, nPitch({ step: 'A', octave: 5, alter: 1 }, d(1, 8)))),
  sb(158.021, vel(77, chPitch([{ step: 'D', octave: 6, alter: 1 }, { step: 'D', octave: 3, alter: 0 }, { step: 'D', octave: 2, alter: 0 }, { step: 'A', octave: 6, alter: 1 }], d(1, 32)))),
  sb(158.552, vel(92, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 8)))),
  sb(159.010, vel(84, chPitch([{ step: 'G', octave: 5, alter: 1 }, { step: 'C', octave: 4, alter: 0 }, { step: 'G', octave: 6, alter: 1 }], d(1, 32)))),
  sb(159.521, vel(93, chPitch([{ step: 'G', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(159.990, vel(120, chPitch([{ step: 'D', octave: 3, alter: 1 }, { step: 'D', octave: 2, alter: 1 }], d(1, 32)))),
  sb(160.542, vel(99, nPitch({ step: 'A', octave: 3, alter: 1 }, d(3, 32)))),
  sb(160.677, vel(30, nPitch({ step: 'A', octave: 3, alter: 0 }, d(1, 16)))),
  sb(161.010, vel(106, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 32)))),
  sb(161.521, vel(99, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'C', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(162.552, vel(106, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 1 }], d(1, 16)))),
  sb(163.073, vel(106, chPitch([{ step: 'D', octave: 6, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'A', octave: 3, alter: 1 }], d(1, 16)))),
  sb(163.542, vel(110, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 2, alter: 1 }], d(1, 16)))),
  sb(164.031, vel(105, chPitch([{ step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 1, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(164.542, vel(93, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 16)))),
  sb(165.052, vel(99, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(165.542, vel(112, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 32)))),
  sb(166.000, vel(98, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(166.510, vel(99, nPitch({ step: 'D', octave: 3, alter: 1 }, d(3, 32)))),
  sb(166.990, vel(111, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 1 }], d(1, 32)))),
  sb(167.490, vel(105, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 3, alter: 1 }], d(1, 32)))),
  sb(168.000, vel(103, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'A', octave: 1, alter: 1 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(168.510, vel(92, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 16)))),
  sb(168.990, vel(97, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(169.458, vel(111, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 0 }], d(1, 16)))),
  sb(169.958, vel(99, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(170.438, vel(97, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(170.906, vel(87, chPitch([{ step: 'A', octave: 4, alter: 1 }, { step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(171.385, vel(105, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(171.885, vel(103, chPitch([{ step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 3, alter: 0 }, { step: 'C', octave: 2, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 16)))),
  sb(172.396, vel(87, nPitch({ step: 'G', octave: 3, alter: 0 }, d(3, 32)))),
  sb(172.885, vel(90, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 16)))),
  sb(173.354, vel(113, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 1 }], d(1, 32)))),
  sb(173.844, vel(96, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 16)))),
  sb(174.344, vel(109, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(174.823, vel(97, chPitch([{ step: 'C', octave: 3, alter: 0 }, { step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'E', octave: 6, alter: 0 }], d(1, 32)))),
  sb(175.323, vel(115, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(175.792, vel(111, chPitch([{ step: 'D', octave: 2, alter: 0 }, { step: 'G', octave: 1, alter: 0 }], d(3, 32)))),
  sb(176.302, vel(83, nPitch({ step: 'G', octave: 2, alter: 0 }, d(1, 32)))),
  sb(176.802, vel(97, nPitch({ step: 'D', octave: 3, alter: 0 }, d(3, 32)))),
  sb(177.281, vel(114, chPitch([{ step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 1 }, { step: 'G', octave: 3, alter: 0 }], d(1, 32)))),
  sb(177.760, vel(106, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(178.250, vel(94, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 16)))),
  sb(178.719, vel(113, chPitch([{ step: 'F', octave: 5, alter: 0 }, { step: 'F', octave: 6, alter: 0 }, { step: 'D', octave: 3, alter: 0 }], d(1, 32)))),
  sb(179.208, vel(80, chPitch([{ step: 'G', octave: 2, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 6, alter: 0 }], d(1, 32)))),
  sb(179.719, vel(104, chPitch([{ step: 'G', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 1, alter: 1 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(180.260, vel(74, nPitch({ step: 'D', octave: 3, alter: 1 }, d(1, 32)))),
  sb(180.708, vel(104, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(181.198, vel(96, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(181.646, vel(103, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 32)))),
  sb(182.146, vel(102, nPitch({ step: 'D', octave: 3, alter: 1 }, d(1, 16)))),
  sb(182.625, vel(85, chPitch([{ step: 'G', octave: 2, alter: 1 }, { step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 6, alter: 0 }], d(1, 32)))),
  sb(183.115, vel(87, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'D', octave: 6, alter: 1 }], d(3, 16)))),
  sb(183.594, vel(122, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 1, alter: 1 }], d(1, 32)))),
  sb(184.073, vel(93, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 8)))),
  sb(184.562, vel(110, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }, { step: 'A', octave: 3, alter: 1 }], d(1, 32)))),
  sb(185.062, vel(111, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'D', octave: 4, alter: 0 }], d(1, 32)))),
  sb(185.510, vel(106, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(185.990, vel(103, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 16)))),
  sb(186.458, vel(112, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 4, alter: 1 }], d(1, 16)))),
  sb(186.562, vel(41, nPitch({ step: 'A', octave: 5, alter: 1 }, d(1, 32)))),
  sb(186.958, vel(107, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(1, 32)))),
  sb(187.438, vel(98, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 3, alter: 0 }, { step: 'C', octave: 2, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(187.927, vel(97, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(188.417, vel(102, nPitch({ step: 'C', octave: 4, alter: 0 }, d(3, 32)))),
  sb(188.875, vel(92, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(189.188, vel(90, nPitch({ step: 'A', octave: 5, alter: 1 }, d(1, 8)))),
  sb(189.375, vel(76, chPitch([{ step: 'D', octave: 6, alter: 1 }, { step: 'D', octave: 3, alter: 0 }, { step: 'D', octave: 2, alter: 0 }, { step: 'A', octave: 6, alter: 1 }], d(1, 32)))),
  sb(189.875, vel(95, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 8)))),
  sb(190.333, vel(105, chPitch([{ step: 'C', octave: 4, alter: 0 }, { step: 'G', octave: 5, alter: 1 }], d(1, 32)))),
  sb(190.438, vel(41, nPitch({ step: 'G', octave: 6, alter: 1 }, d(1, 32)))),
  sb(190.854, vel(96, chPitch([{ step: 'G', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 8)))),
  sb(191.323, vel(122, chPitch([{ step: 'D', octave: 3, alter: 1 }, { step: 'D', octave: 2, alter: 1 }], d(1, 32)))),
  sb(192.781, vel(98, chPitch([{ step: 'F', octave: 6, alter: 0 }, { step: 'C', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }], d(3, 8)))),
  sb(195.344, vel(79, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'D', octave: 4, alter: 1 }, { step: 'G', octave: 3, alter: 1 }], d(1, 32)))),
  sb(197.073, vel(84, chPitch([{ step: 'D', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 1 }], d(1, 32)))),
  sb(198.625, vel(92, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 16)))),
  sb(199.677, vel(87, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'A', octave: 3, alter: 1 }, { step: 'A', octave: 4, alter: 1 }], d(1, 32)))),
  sb(201.271, vel(90, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(202.271, vel(56, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 32)))),
  sb(202.792, vel(90, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 8)))),
  sb(203.281, vel(82, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 8)))),
  sb(203.812, vel(61, chPitch([{ step: 'A', octave: 4, alter: 1 }, { step: 'C', octave: 4, alter: 0 }, { step: 'D', octave: 5, alter: 1 }], d(1, 32)))),
  sb(204.312, vel(52, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 32)))),
  sb(204.854, vel(81, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(205.646, vel(57, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 4)))),
  sb(205.750, vel(80, nPitch({ step: 'D', octave: 5, alter: 1 }, d(1, 8)))),
  sb(205.885, vel(86, chPitch([{ step: 'D', octave: 4, alter: 0 }, { step: 'F', octave: 5, alter: 0 }], d(1, 8)))),
  sb(206.375, vel(56, nPitch({ step: 'F', octave: 4, alter: 0 }, d(1, 32)))),
  sb(206.917, vel(77, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(207.531, vel(56, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'F', octave: 5, alter: 0 }], d(1, 32)))),
  sb(207.906, vel(88, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 1 }, { step: 'D', octave: 3, alter: 1 }], d(3, 16)))),
  sb(208.510, vel(65, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 8)))),
  sb(208.979, vel(74, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 16)))),
  sb(209.448, vel(90, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(209.938, vel(98, chPitch([{ step: 'G', octave: 5, alter: 1 }, { step: 'G', octave: 4, alter: 1 }], d(1, 32)))),
  sb(210.458, vel(69, chPitch([{ step: 'A', octave: 4, alter: 1 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(210.906, vel(81, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 16)))),
  sb(211.427, vel(75, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 32)))),
  sb(211.896, vel(98, chPitch([{ step: 'F', octave: 2, alter: 0 }, { step: 'G', octave: 5, alter: 1 }, { step: 'G', octave: 4, alter: 1 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(212.427, vel(75, nPitch({ step: 'C', octave: 3, alter: 0 }, d(3, 32)))),
  sb(212.917, vel(76, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 8)))),
  sb(213.396, vel(76, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 32)))),
  sb(213.906, vel(83, nPitch({ step: 'C', octave: 4, alter: 0 }, d(1, 32)))),
  sb(214.375, vel(83, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 32)))),
  sb(214.823, vel(97, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 6, alter: 0 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(215.856, vel(85, chPitch([{ step: 'G', octave: 2, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 1 }], d(1, 32)))),
  sb(216.427, vel(83, nPitch({ step: 'D', octave: 3, alter: 0 }, d(3, 32)))),
  sb(216.927, vel(82, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(217.377, vel(97, chPitch([{ step: 'D', octave: 6, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'A', octave: 3, alter: 1 }], d(1, 32)))),
  sb(217.885, vel(79, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 16)))),
  sb(218.354, vel(87, nPitch({ step: 'D', octave: 3, alter: 0 }, d(1, 8)))),
  sb(218.812, vel(91, chPitch([{ step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'G', octave: 2, alter: 0 }], d(1, 32)))),
  sb(219.292, vel(95, chPitch([{ step: 'D', octave: 6, alter: 1 }, { step: 'D', octave: 5, alter: 1 }], d(1, 32)))),
  sb(219.781, vel(94, chPitch([{ step: 'G', octave: 2, alter: 1 }, { step: 'C', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 5, alter: 0 }], d(1, 32)))),
  sb(220.292, vel(82, nPitch({ step: 'D', octave: 3, alter: 1 }, d(1, 8)))),
  sb(220.781, vel(85, nPitch({ step: 'G', octave: 3, alter: 1 }, d(1, 16)))),
  sb(221.250, vel(103, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 6, alter: 0 }, { step: 'D', octave: 5, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 16)))),
  sb(221.750, vel(79, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 16)))),
  sb(222.177, vel(78, nPitch({ step: 'C', octave: 4, alter: 0 }, d(3, 32)))),
  sb(222.708, vel(84, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'G', octave: 3, alter: 1 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(223.438, vel(82, nPitch({ step: 'A', octave: 1, alter: 1 }, d(3, 32)))),
  sb(223.635, vel(108, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'D', octave: 6, alter: 0 }, { step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 0 }], d(3, 32)))),
  sb(224.229, vel(84, nPitch({ step: 'F', octave: 3, alter: 0 }, d(3, 32)))),
  sb(224.719, vel(92, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(225.240, vel(90, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'D', octave: 5, alter: 1 }, { step: 'D', octave: 4, alter: 0 }, { step: 'D', octave: 6, alter: 1 }], d(1, 32)))),
  sb(225.750, vel(90, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 16)))),
  sb(226.250, vel(94, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 8)))),
  sb(226.771, vel(111, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'F', octave: 6, alter: 0 }, { step: 'F', octave: 5, alter: 0 }], d(1, 32)))),
  sb(227.385, vel(93, nPitch({ step: 'F', octave: 3, alter: 0 }, d(1, 32)))),
  sb(228.083, vel(110, chPitch([{ step: 'C', octave: 2, alter: 0 }, { step: 'A', octave: 5, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'G', octave: 5, alter: 0 }], d(1, 32)))),
  sb(228.198, vel(37, nPitch({ step: 'D', octave: 6, alter: 1 }, d(1, 32)))),
  sb(237.260, vel(60, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 32)))),
  sb(238.292, vel(22, nPitch({ step: 'D', octave: 5, alter: 1 }, d(1, 8)))),
  sb(238.792, vel(82, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 16)))),
  sb(239.594, vel(54, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'A', octave: 4, alter: 1 }, { step: 'G', octave: 3, alter: 1 }, { step: 'D', octave: 4, alter: 1 }], d(1, 32)))),
  sb(241.844, vel(72, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(243.969, vel(85, nPitch({ step: 'F', octave: 5, alter: 0 }, d(3, 32)))),
  sb(245.323, vel(61, chPitch([{ step: 'A', octave: 4, alter: 1 }, { step: 'D', octave: 4, alter: 1 }, { step: 'A', octave: 3, alter: 1 }], d(1, 32)))),
  sb(245.500, vel(19, nPitch({ step: 'D', octave: 5, alter: 1 }, d(1, 32)))),
  sb(247.333, vel(80, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(249.396, vel(84, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 32)))),
  sb(249.948, vel(72, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 8)))),
  sb(250.531, vel(56, chPitch([{ step: 'A', octave: 4, alter: 1 }, { step: 'D', octave: 5, alter: 1 }, { step: 'G', octave: 4, alter: 0 }, { step: 'C', octave: 4, alter: 0 }], d(1, 32)))),
  sb(252.365, vel(71, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 2)))),
  sb(254.333, vel(94, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 8)))),
  sb(254.917, vel(92, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(255.438, vel(65, nPitch({ step: 'G', octave: 3, alter: 0 }, d(1, 32)))),
  sb(256.042, vel(42, nPitch({ step: 'D', octave: 4, alter: 0 }, d(1, 32)))),
  sb(256.604, vel(42, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(257.260, vel(44, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 32)))),
  sb(259.323, vel(101, nPitch({ step: 'F', octave: 5, alter: 0 }, d(3, 32)))),
  sb(259.917, vel(83, nPitch({ step: 'G', octave: 5, alter: 0 }, d(1, 16)))),
  sb(260.500, vel(82, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'G', octave: 3, alter: 1 }], d(1, 32)))),
  sb(260.677, vel(15, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 32)))),
  sb(261.125, vel(40, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 32)))),
  sb(261.677, vel(38, nPitch({ step: 'G', octave: 4, alter: 1 }, d(1, 32)))),
  sb(262.281, vel(70, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 32)))),
  sb(264.344, vel(94, nPitch({ step: 'G', octave: 5, alter: 0 }, d(3, 16)))),
  sb(265.073, vel(29, nPitch({ step: 'D', octave: 5, alter: 1 }, d(3, 8)))),
  sb(265.490, vel(55, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 4)))),
  sb(266.625, vel(87, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 32)))),
  sb(267.260, vel(91, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(267.854, vel(57, nPitch({ step: 'F', octave: 4, alter: 0 }, d(1, 32)))),
  sb(268.969, vel(81, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 8)))),
  sb(269.490, vel(81, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(270.094, vel(64, chPitch([{ step: 'A', octave: 4, alter: 1 }, { step: 'C', octave: 4, alter: 0 }], d(1, 32)))),
  sb(270.240, vel(26, nPitch({ step: 'D', octave: 5, alter: 1 }, d(3, 16)))),
  sb(272.083, vel(48, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 4)))),
  sb(272.250, vel(57, nPitch({ step: 'D', octave: 5, alter: 1 }, d(1, 32)))),
  sb(272.469, vel(40, chPitch([{ step: 'D', octave: 4, alter: 0 }, { step: 'A', octave: 5, alter: 1 }], d(1, 32)))),
  sb(273.542, vel(96, nPitch({ step: 'G', octave: 5, alter: 1 }, d(1, 16)))),
  sb(274.135, vel(91, chPitch([{ step: 'G', octave: 5, alter: 0 }, { step: 'A', octave: 4, alter: 1 }], d(1, 32)))),
  sb(274.729, vel(55, nPitch({ step: 'D', octave: 4, alter: 1 }, d(1, 32)))),
  sb(276.958, vel(74, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 32)))),
  sb(279.969, vel(87, nPitch({ step: 'D', octave: 5, alter: 0 }, d(1, 32)))),
  sb(280.740, vel(31, nPitch({ step: 'D', octave: 5, alter: 1 }, d(1, 8)))),
  sb(281.240, vel(97, nPitch({ step: 'F', octave: 5, alter: 0 }, d(1, 16)))),
  sb(281.927, vel(85, chPitch([{ step: 'D', octave: 5, alter: 1 }, { step: 'C', octave: 3, alter: 0 }, { step: 'C', octave: 2, alter: 0 }], d(1, 32)))),
  sb(282.052, vel(28, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 8)))),
  sb(282.521, vel(72, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 16)))),
  sb(283.146, vel(31, nPitch({ step: 'D', octave: 5, alter: 1 }, d(1, 16)))),
  sb(283.594, vel(93, chPitch([{ step: 'A', octave: 2, alter: 1 }, { step: 'A', octave: 1, alter: 1 }, { step: 'D', octave: 5, alter: 0 }, { step: 'F', octave: 4, alter: 0 }], d(1, 32)))),
  sb(283.729, vel(37, nPitch({ step: 'A', octave: 4, alter: 1 }, d(3, 32)))),
  sb(284.719, vel(107, chPitch([{ step: 'F', octave: 4, alter: 0 }, { step: 'A', octave: 4, alter: 1 }], d(1, 8)))),
  sb(285.271, vel(94, nPitch({ step: 'A', octave: 3, alter: 1 }, d(1, 32)))),
  sb(285.823, vel(101, nPitch({ step: 'F', octave: 4, alter: 0 }, d(1, 16)))),
  sb(286.479, vel(92, chPitch([{ step: 'A', octave: 3, alter: 1 }, { step: 'D', octave: 3, alter: 1 }, { step: 'D', octave: 2, alter: 1 }, { step: 'F', octave: 4, alter: 0 }, { step: 'A', octave: 2, alter: 1 }], d(1, 32)))),
  sb(286.688, vel(96, nPitch({ step: 'G', octave: 4, alter: 0 }, d(1, 32)))),
  sb(287.500, vel(71, nPitch({ step: 'A', octave: 4, alter: 1 }, d(1, 32)))),
];

/**
 * Pedal events for You Can Become a Hero
 * 64 sustain pedal events extracted from MIDI
 */
export const YOU_CAN_BECOME_A_HERO_PEDALS: PedalEvent[] = [
  { type: 'pedal', pedalType: 'sustain', startBeat: 4.000, endBeat: 8.521 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 9.615, endBeat: 14.792 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 16.583, endBeat: 20.229 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 21.615, endBeat: 31.240 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 33.094, endBeat: 41.062 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 41.615, endBeat: 43.469 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 43.688, endBeat: 45.740 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 46.031, endBeat: 51.948 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 52.167, endBeat: 56.812 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 57.031, endBeat: 61.583 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 61.896, endBeat: 71.083 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 71.344, endBeat: 80.208 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 80.438, endBeat: 82.292 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 82.542, endBeat: 84.333 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 84.594, endBeat: 89.844 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 90.125, endBeat: 94.417 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 94.740, endBeat: 98.677 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 98.958, endBeat: 100.656 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 100.979, endBeat: 102.677 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 102.990, endBeat: 106.958 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 107.281, endBeat: 111.031 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 111.312, endBeat: 115.188 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 115.375, endBeat: 119.062 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 119.281, endBeat: 123.156 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 123.344, endBeat: 127.250 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 127.448, endBeat: 131.823 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 132.021, endBeat: 136.115 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 136.312, endBeat: 140.083 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 140.312, endBeat: 144.156 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 144.312, endBeat: 148.083 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 148.312, endBeat: 152.021 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 152.188, endBeat: 155.990 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 156.188, endBeat: 158.010 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 158.167, endBeat: 159.833 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 160.021, endBeat: 163.958 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 164.125, endBeat: 167.927 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 168.094, endBeat: 171.802 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 171.958, endBeat: 175.708 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 175.865, endBeat: 179.646 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 179.865, endBeat: 183.448 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 183.615, endBeat: 187.354 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 187.510, endBeat: 189.302 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 189.469, endBeat: 191.062 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 191.198, endBeat: 195.000 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 195.260, endBeat: 195.542 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 195.771, endBeat: 199.771 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 200.094, endBeat: 203.865 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 204.062, endBeat: 205.854 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 206.073, endBeat: 207.969 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 208.188, endBeat: 211.969 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 212.188, endBeat: 215.844 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 216.031, endBeat: 219.802 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 220.031, endBeat: 223.552 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 223.740, endBeat: 228.125 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 231.323, endBeat: 235.740 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 236.896, endBeat: 239.677 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 240.448, endBeat: 245.469 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 246.302, endBeat: 250.656 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 251.490, endBeat: 260.573 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 260.927, endBeat: 270.271 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 270.500, endBeat: 272.354 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 272.677, endBeat: 274.562 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 275.042, endBeat: 283.719 },
  { type: 'pedal', pedalType: 'sustain', startBeat: 283.875, endBeat: 286.594 },
];
export const DEMO_SONGS = {
  happyBirthday: {
    title: 'Happy Birthday',
    elements: HAPPY_BIRTHDAY,
    timeSignature: { numerator: 3, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' as const },
    tempo: 120,
  },
  interstellar: {
    title: 'Interstellar Main Theme',
    elements: INTERSTELLAR_THEME,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' as const },
    tempo: 100,
  },
  jayChouQinghuaci: {
    title: '青花瓷 (Blue & White Porcelain)',
    elements: JAY_CHOU_QINGHUACI,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 1, mode: 'major' as const },
    tempo: 72,
  },
  youCanBecomeAHero: {
    title: 'You Can Become a Hero (My Hero Academia)',
    elements: YOU_CAN_BECOME_A_HERO,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' as const },
    tempo: 120,
    pedalEvents: YOU_CAN_BECOME_A_HERO_PEDALS,
  },
};
