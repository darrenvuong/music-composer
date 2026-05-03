/**
 * MIDI Export Performance Benchmarks
 *
 * Measures throughput of compositionToMidi across different composition scales.
 */
import { bench, describe } from 'vitest';
import { compositionToMidi } from '../../MidiExporter';
import type { Composition, Track, Stave, Voice, Measure, Note, Duration } from 'types';

let idCounter = 0;
function benchId(): string { return `b-${++idCounter}`; }
const QUARTER: Duration = { numerator: 1, denominator: 4 };

function makeComp(trackCount: number, measures: number): Composition {
  idCounter = 0;
  const note = (): Note => ({
    id: benchId(), type: 'note',
    pitch: { step: 'C', octave: 4, alter: 0 },
    duration: QUARTER, velocity: 80,
  });
  const meas = (n: number): Measure => ({
    id: benchId(), number: n,
    elements: [note(), note(), note(), note()],
  });
  const voice = (mc: number): Voice => ({
    id: benchId(),
    measures: Array.from({ length: mc }, (_, i) => meas(i + 1)),
  });
  const track = (mc: number): Track => ({
    id: benchId(), name: 'Piano', instrumentId: 'piano',
    staves: [{ id: benchId(), clef: 'treble', voices: [voice(mc)] } as Stave],
    volume: 1, pan: 0, muted: false, solo: false,
  });
  return {
    schemaVersion: 1, id: benchId(), title: 'Bench',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 120,
    tracks: Array.from({ length: trackCount }, () => track(measures)),
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  };
}

describe('MIDI Export Performance', () => {
  const singleTrack = makeComp(1, 4);
  const twoTracks = makeComp(2, 4);
  const fourTracks = makeComp(4, 4);
  const ensemble = makeComp(4, 8);

  bench('single track, 4 measures (16 notes)', () => {
    compositionToMidi(singleTrack);
  });

  bench('2 tracks, 4 measures (32 notes)', () => {
    compositionToMidi(twoTracks);
  });

  bench('4 tracks, 4 measures (64 notes)', () => {
    compositionToMidi(fourTracks);
  });

  bench('4 tracks, 8 measures (128 notes)', () => {
    compositionToMidi(ensemble);
  });
});
