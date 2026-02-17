/**
 * Core MIDI export tests: notes, chords, velocity, time/key sigs, pedals, ties.
 */

import { Midi } from '@tonejs/midi';
import { compositionToMidi, compositionToMidiBlob } from '../MidiExporter';
import { applyVelocityCurve } from 'music-engine/velocityCurve';
import { PedalEvent } from 'types';
import { createComposition, createNote, createChord, createRest, compositionWithElements } from './testHelpers';

describe('MidiExporter', () => {
  it('should return a valid ArrayBuffer for empty composition', () => {
    const buffer = compositionToMidi(createComposition());
    expect(buffer).toBeInstanceOf(ArrayBuffer);
    expect(buffer.byteLength).toBeGreaterThan(0);
    expect(new Midi(buffer)).toBeDefined();
  });

  it('should export single note with correct MIDI number and duration', () => {
    const composition = compositionWithElements([
      createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
    ]);
    const parsed = new Midi(compositionToMidi(composition));
    const notes = parsed.tracks.filter(t => t.notes.length > 0)[0].notes;

    expect(notes.length).toBe(1);
    expect(notes[0].midi).toBe(60);
    expect(notes[0].duration).toBeCloseTo(0.5, 2);
  });

  it('should export chord with multiple simultaneous notes', () => {
    const composition = compositionWithElements([
      createChord(
        [{ step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }],
        { numerator: 1, denominator: 4 }
      ),
    ]);
    const notes = new Midi(compositionToMidi(composition)).tracks.filter(t => t.notes.length > 0)[0].notes;

    expect(notes.length).toBe(3);
    expect(new Set(notes.map(n => n.time)).size).toBe(1);
    expect(notes.map(n => n.midi).sort((a, b) => a - b)).toEqual([60, 64, 67]);
  });

  it('should apply square velocity curve', () => {
    const composition = compositionWithElements([
      createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }, { velocity: 100 }),
    ]);
    const notes = new Midi(compositionToMidi(composition)).tracks.filter(t => t.notes.length > 0)[0].notes;
    expect(notes[0].velocity).toBeCloseTo(applyVelocityCurve(100, 'square') / 127, 2);
  });

  it('should apply velocity curve to default velocity (80)', () => {
    const composition = compositionWithElements([
      createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
    ]);
    const notes = new Midi(compositionToMidi(composition)).tracks.filter(t => t.notes.length > 0)[0].notes;
    expect(notes[0].velocity).toBeCloseTo(applyVelocityCurve(80, 'square') / 127, 2);
  });

  it('should export time signature and key signature', () => {
    const composition = createComposition({
      timeSignature: { numerator: 3, denominator: 4 },
      keySignature: { fifths: 1, mode: 'major' },
    });
    const parsed = new Midi(compositionToMidi(composition));

    expect(parsed.header.timeSignatures[0].timeSignature).toEqual([3, 4]);
    expect(parsed.header.keySignatures[0].scale).toBe('major');
  });

  it('should export tempo correctly', () => {
    const parsed = new Midi(compositionToMidi(createComposition({ tempo: 120 })));
    expect(parsed.header.tempos[0].bpm).toBe(120);
  });

  it('should export sustain pedal events as CC64', () => {
    const composition = compositionWithElements(
      [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 2 })],
      { pedalEvents: [{ type: 'pedal', pedalType: 'sustain', startBeat: 0, endBeat: 2 } as PedalEvent] }
    );
    const parsed = new Midi(compositionToMidi(composition));

    let foundCC64 = false;
    for (const track of parsed.tracks) {
      const cc64 = track.controlChanges?.[64];
      if (cc64 && cc64.length >= 2) {
        foundCC64 = true;
        expect(cc64.filter(e => e.value >= 0.5).length).toBeGreaterThan(0);
        expect(cc64.filter(e => e.value < 0.5).length).toBeGreaterThan(0);
      }
    }
    expect(foundCC64).toBe(true);
  });

  it('should combine tied notes into single longer note', () => {
    const composition = compositionWithElements([
      createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }, { tieStart: true }),
      createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }, { tieEnd: true }),
    ]);
    const notes = new Midi(compositionToMidi(composition)).tracks.filter(t => t.notes.length > 0)[0].notes;

    expect(notes.length).toBe(1);
    expect(notes[0].duration).toBeCloseTo(1.0, 2);
  });

  it('should handle rests by advancing time', () => {
    const composition = compositionWithElements([
      createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
      createRest({ numerator: 1, denominator: 4 }),
      createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
    ]);
    const notes = new Midi(compositionToMidi(composition)).tracks.filter(t => t.notes.length > 0)[0].notes;
    notes.sort((a, b) => a.time - b.time);

    expect(notes.length).toBe(2);
    expect(notes[0].time).toBeCloseTo(0, 2);
    expect(notes[1].time).toBeCloseTo(1.0, 2);
  });

  it('should handle sharps and flats', () => {
    const composition = compositionWithElements([
      createNote({ step: 'F', octave: 4, alter: 1 }, { numerator: 1, denominator: 4 }),
      createNote({ step: 'B', octave: 4, alter: -1 }, { numerator: 1, denominator: 4 }),
    ]);
    const notes = new Midi(compositionToMidi(composition)).tracks.filter(t => t.notes.length > 0)[0].notes;
    expect(notes.map(n => n.midi).sort((a, b) => a - b)).toEqual([66, 70]);
  });

  it('should return a Blob with MIDI mime type', () => {
    const blob = compositionToMidiBlob(createComposition());
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('audio/midi');
    expect(blob.size).toBeGreaterThan(0);
  });
});
