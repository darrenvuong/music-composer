/**
 * Tests for compositionTrackToMidi: per-track export used by the backend
 * for sfizz rendering. Each call yields a 2-track SMF (meta + the chosen
 * instrument track).
 */

import {
  compositionTrackToMidi,
  INSTRUMENT_GM_PROGRAM,
} from '../MidiExporter';
import { Midi } from '@tonejs/midi';
import {
  createNote,
  createComposition,
  compositionWithMultiTracks,
} from './testHelpers';

function parseMidi(buffer: ArrayBuffer): InstanceType<typeof Midi> {
  return new Midi(new Uint8Array(buffer));
}

const tracksFor = (extras: Partial<Parameters<typeof compositionWithMultiTracks>[0][number]>[] = []) =>
  compositionWithMultiTracks([
    {
      id: 'track-1',
      name: 'Piano',
      instrumentId: 'piano',
      elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      ...extras[0],
    },
    {
      id: 'track-2',
      name: 'Violin',
      instrumentId: 'violin',
      elements: [createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 })],
      ...extras[1],
    },
    {
      id: 'track-3',
      name: 'Drums',
      instrumentId: 'drum-kit',
      elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      ...extras[2],
    },
  ]);

describe('compositionTrackToMidi — bounds + structure', () => {
  it('throws on a negative track index', () => {
    const composition = tracksFor();
    expect(() => compositionTrackToMidi(composition, -1)).toThrow(/out of range/);
  });

  it('throws when trackIndex >= track count', () => {
    const composition = tracksFor(); // 3 tracks → indexes 0..2
    expect(() => compositionTrackToMidi(composition, 3)).toThrow(/out of range/);
  });

  it('produces a 2-track SMF: meta track + selected instrument track', () => {
    const composition = tracksFor();
    const midi = parseMidi(compositionTrackToMidi(composition, 0));
    expect(midi.tracks).toHaveLength(2);
  });
});

describe('compositionTrackToMidi — instrument routing', () => {
  it('routes a piano track to channel 0 with GM program 0', () => {
    const composition = tracksFor();
    const midi = parseMidi(compositionTrackToMidi(composition, 0));
    const instrumentTrack = midi.tracks.find((t) => t.notes.length > 0);
    expect(instrumentTrack).toBeDefined();
    expect(instrumentTrack!.channel).toBe(0);
    expect(instrumentTrack!.instrument.number).toBe(INSTRUMENT_GM_PROGRAM.piano);
  });

  it('routes a violin track to channel 0 with the violin GM program', () => {
    const composition = tracksFor();
    const midi = parseMidi(compositionTrackToMidi(composition, 1));
    const instrumentTrack = midi.tracks.find((t) => t.notes.length > 0);
    expect(instrumentTrack!.channel).toBe(0);
    expect(instrumentTrack!.instrument.number).toBe(INSTRUMENT_GM_PROGRAM.violin);
  });

  it('routes a drum-kit track to channel 9 with program 0', () => {
    const composition = tracksFor();
    const midi = parseMidi(compositionTrackToMidi(composition, 2));
    const instrumentTrack = midi.tracks.find((t) => t.notes.length > 0);
    expect(instrumentTrack!.channel).toBe(9);
    expect(instrumentTrack!.instrument.number).toBe(0);
  });

  it('falls back to GM program 0 (piano) for an unknown instrumentId', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const composition = createComposition({
      tracks: [
        {
          id: 't',
          name: 'Mystery',
          instrumentId: 'definitely-not-a-real-instrument',
          staves: [
            {
              id: 's',
              clef: 'treble',
              voices: [
                {
                  id: 'v',
                  measures: [
                    {
                      id: 'm',
                      number: 1,
                      elements: [
                        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    const midi = parseMidi(compositionTrackToMidi(composition, 0));
    const instrumentTrack = midi.tracks.find((t) => t.notes.length > 0);
    expect(instrumentTrack!.instrument.number).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringMatching(/Unknown instrument ID/)
    );
    warnSpy.mockRestore();
  });
});

describe('compositionTrackToMidi — options', () => {
  it('velocityTransform is applied to every note', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-1',
        name: 'Piano',
        instrumentId: 'piano',
        elements: [
          createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }, { velocity: 80 }),
          createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }, { velocity: 100 }),
        ],
      },
    ]);

    const midi = parseMidi(
      compositionTrackToMidi(composition, 0, {
        velocityTransform: (v) => Math.min(127, v + 20),
      })
    );

    const notes = midi.tracks.find((t) => t.notes.length > 0)!.notes;
    // velocity is normalized to (0, 1] in @tonejs/midi
    expect(notes[0].velocity).toBeCloseTo(100 / 127, 2);
    expect(notes[1].velocity).toBeCloseTo(120 / 127, 2);
  });

  it('emits an All Notes Off CC at the end when releaseTailSeconds is set', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-1',
        name: 'Piano',
        instrumentId: 'piano',
        elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
    ]);

    const midi = parseMidi(
      compositionTrackToMidi(composition, 0, { releaseTailSeconds: 1.5 })
    );

    const instrumentTrack = midi.tracks.find((t) => t.notes.length > 0)!;
    const allNotesOff = instrumentTrack.controlChanges[123];
    expect(allNotesOff).toBeDefined();
    expect(allNotesOff.length).toBeGreaterThan(0);
    // Tail event lands after the last note ends
    const lastNoteEnd = instrumentTrack.notes[0].time + instrumentTrack.notes[0].duration;
    expect(allNotesOff[0].time).toBeGreaterThan(lastNoteEnd);
  });

  it('emits no tail event when there are no notes (avoids garbage CC at t=0)', () => {
    const composition = compositionWithMultiTracks([
      { id: 'track-1', name: 'Empty', instrumentId: 'piano', elements: [] },
    ]);

    const midi = parseMidi(
      compositionTrackToMidi(composition, 0, { releaseTailSeconds: 1.0 })
    );
    const instrumentTrack = midi.tracks[1];
    expect(instrumentTrack.controlChanges[123]).toBeUndefined();
  });
});

describe('INSTRUMENT_GM_PROGRAM map', () => {
  it('maps every entry to a valid GM program (0–127)', () => {
    for (const [id, program] of Object.entries(INSTRUMENT_GM_PROGRAM)) {
      expect(typeof program).toBe('number');
      expect(program).toBeGreaterThanOrEqual(0);
      expect(program).toBeLessThanOrEqual(127);
      // Sanity check: the key looks like a kebab-case instrument id, not garbage
      expect(id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('covers a representative slice of GM families', () => {
    expect(INSTRUMENT_GM_PROGRAM.piano).toBe(0);
    expect(INSTRUMENT_GM_PROGRAM.violin).toBe(40);
    expect(INSTRUMENT_GM_PROGRAM.trumpet).toBe(56);
    expect(INSTRUMENT_GM_PROGRAM.flute).toBe(73);
  });

  it('contains exactly 128 entries (one per GM program slot)', () => {
    expect(Object.keys(INSTRUMENT_GM_PROGRAM)).toHaveLength(128);
  });

  it('uses each GM program slot exactly once (no duplicates)', () => {
    const programs = Object.values(INSTRUMENT_GM_PROGRAM);
    expect(new Set(programs).size).toBe(programs.length);
  });
});
