/**
 * Strings Overlap Debug Demo
 *
 * A focused A/B comparison extracted from docs/demo_midi/Titantic.mid (track 2).
 * - Track 1: single sustained note (E5)
 * - Track 2: overlapping notes (E5 then B4 before E5 ends)
 *
 * Source MIDI data (PPQ 480, tempo 120):
 * - E5: start 4584 ticks, duration 4118 ticks, velocity 54
 * - B4: start 5800 ticks, duration 2840 ticks, velocity 68
 *
 * We normalize start to beat 0 in this demo:
 * - E5 starts at beat 0
 * - B4 starts at beat (5800 - 4584) / 480 = 2.5333...
 */

import type { Composition, Measure, Note, Rest, Stave, Voice, Track, Pitch } from 'types';

type Alter = Pitch['alter'];

let idCounter = 0;
function genId(prefix: string): string {
  idCounter++;
  return `${prefix}-strings-overlap-demo-${Date.now()}-${idCounter}`;
}

function note(
  step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B',
  octave: number,
  durNum: number,
  durDen: number,
  options?: {
    alter?: Alter;
    velocity?: number;
    startBeat?: number;
    durationTicks?: number;
    ppq?: number;
  }
): Note {
  return {
    type: 'note',
    id: genId('note'),
    pitch: { step, octave, alter: options?.alter },
    duration: { numerator: durNum, denominator: durDen },
    velocity: options?.velocity ?? 80,
    startBeat: options?.startBeat,
    durationTicks: options?.durationTicks,
    ppq: options?.ppq,
  };
}

function rest(durNum: number, durDen: number): Rest {
  return {
    type: 'rest',
    id: genId('rest'),
    duration: { numerator: durNum, denominator: durDen },
  };
}

function measure(num: number, elements: Array<Note | Rest>): Measure {
  return {
    id: genId('measure'),
    number: num,
    elements,
  };
}

function voice(measures: Measure[]): Voice {
  return { id: genId('voice'), measures };
}

function stave(clef: 'treble' | 'bass', voices: Voice[]): Stave {
  return { id: genId('stave'), clef, voices };
}

/**
 * Get a fresh copy of the strings overlap debug demo.
 */
export function getStringsOverlapDebugDemo(): Composition {
  idCounter = 0;

  const PPQ = 480;
  const TITANIC_E5_DURATION_TICKS = 4118;
  const TITANIC_B4_DURATION_TICKS = 2840;
  const TITANIC_OVERLAP_OFFSET_BEATS = (5800 - 4584) / PPQ; // 2.533333...

  const singleTrackMeasures: Measure[] = [
    measure(1, [
      // Single-note reference (from Titanic strings track 2)
      note('E', 5, 1, 1, {
        velocity: 54,
        startBeat: 0,
        durationTicks: TITANIC_E5_DURATION_TICKS,
        ppq: PPQ,
      }),
    ]),
    measure(2, [rest(1, 1)]),
    measure(3, [rest(1, 1)]),
    measure(4, [rest(1, 1)]),
  ];

  const overlapTrackMeasures: Measure[] = [
    measure(1, [
      // First note from Titanic overlap pair
      note('E', 5, 1, 1, {
        velocity: 54,
        startBeat: 0,
        durationTicks: TITANIC_E5_DURATION_TICKS,
        ppq: PPQ,
      }),
      // Second note starts while E5 is still sounding
      note('B', 4, 1, 1, {
        velocity: 68,
        startBeat: TITANIC_OVERLAP_OFFSET_BEATS,
        durationTicks: TITANIC_B4_DURATION_TICKS,
        ppq: PPQ,
      }),
    ]),
    measure(2, [rest(1, 1)]),
    measure(3, [rest(1, 1)]),
    measure(4, [rest(1, 1)]),
  ];

  const singleTrack: Track = {
    id: genId('track'),
    name: 'Titanic Strings - Single Note',
    instrumentId: 'string-ensemble-2',
    staves: [stave('treble', [voice(singleTrackMeasures)])],
    parts: [],
    volume: 1,
    pan: -0.2,
    muted: false,
    solo: false,
  };

  const overlapTrack: Track = {
    id: genId('track'),
    name: 'Titanic Strings - Overlap Pair',
    instrumentId: 'string-ensemble-2',
    staves: [stave('treble', [voice(overlapTrackMeasures)])],
    parts: [],
    volume: 1,
    pan: 0.2,
    muted: false,
    solo: false,
  };

  return {
    schemaVersion: 1,
    id: genId('composition'),
    title: 'Titanic Strings Overlap Debug',
    composer: 'Debug Demo',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 120,
    tracks: [singleTrack, overlapTrack],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
