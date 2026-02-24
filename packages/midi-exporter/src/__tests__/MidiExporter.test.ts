/**
 * Core MIDI export tests: notes, chords, velocity, time/key sigs, pedals, ties.
 * Multi-track MIDI export tests for backend rendering.
 */

import { Midi } from '@tonejs/midi';
import { compositionToMidi, compositionToMidiBlob, compositionToMultiTrackMidi } from '../MidiExporter';
import { applyVelocityCurve } from 'music-engine/velocityCurve';
import { PedalEvent } from 'types';
import { createComposition, createNote, createChord, createRest, compositionWithElements, compositionWithMultiTracks } from './testHelpers';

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

describe('compositionToMultiTrackMidi', () => {
  it('should produce one MIDI track per composition track plus meta track', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-piano',
        name: 'Piano',
        instrumentId: 'piano',
        elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
      {
        id: 'track-violin',
        name: 'Violin',
        instrumentId: 'violin',
        elements: [createNote({ step: 'A', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
      {
        id: 'track-flute',
        name: 'Flute',
        instrumentId: 'flute',
        elements: [createNote({ step: 'E', octave: 5 }, { numerator: 1, denominator: 4 })],
      },
    ]);

    const buffer = compositionToMultiTrackMidi(composition);
    expect(buffer).toBeInstanceOf(ArrayBuffer);

    const parsed = new Midi(buffer);

    // 1 meta track + 3 note tracks = 4 total
    expect(parsed.tracks.length).toBe(4);

    // Track 0 is meta (no notes)
    expect(parsed.tracks[0].name).toBe('Meta');
    expect(parsed.tracks[0].notes.length).toBe(0);

    // Track 1: Piano — channel 0, GM program 0
    const pianoTrack = parsed.tracks[1];
    expect(pianoTrack.name).toBe('Piano');
    expect(pianoTrack.channel).toBe(0);
    expect(pianoTrack.instrument.number).toBe(0);
    expect(pianoTrack.notes.length).toBe(1);
    expect(pianoTrack.notes[0].midi).toBe(60); // C4

    // Track 2: Violin — channel 1, GM program 40
    const violinTrack = parsed.tracks[2];
    expect(violinTrack.name).toBe('Violin');
    expect(violinTrack.channel).toBe(1);
    expect(violinTrack.instrument.number).toBe(40);
    expect(violinTrack.notes.length).toBe(1);
    expect(violinTrack.notes[0].midi).toBe(69); // A4

    // Track 3: Flute — channel 2, GM program 73
    const fluteTrack = parsed.tracks[3];
    expect(fluteTrack.name).toBe('Flute');
    expect(fluteTrack.channel).toBe(2);
    expect(fluteTrack.instrument.number).toBe(73);
    expect(fluteTrack.notes.length).toBe(1);
    expect(fluteTrack.notes[0].midi).toBe(76); // E5
  });

  it('should assign drum-kit track to MIDI channel 9', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-piano',
        name: 'Piano',
        instrumentId: 'piano',
        elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
      {
        id: 'track-drums',
        name: 'Drums',
        instrumentId: 'drum-kit',
        elements: [createNote({ step: 'C', octave: 2 }, { numerator: 1, denominator: 4 })],
      },
    ]);

    const parsed = new Midi(compositionToMultiTrackMidi(composition));

    // Track 1: Piano — channel 0
    expect(parsed.tracks[1].channel).toBe(0);

    // Track 2: Drums — channel 9 (GM standard)
    expect(parsed.tracks[2].channel).toBe(9);
  });

  it('should default to piano (GM program 0) for tracks with no instrumentId', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-default',
        name: 'Default Track',
        instrumentId: '',  // Will be treated as falsy, defaulting to 'piano'
        elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
    ]);

    // Override the track to have no instrumentId
    composition.tracks[0].instrumentId = undefined;

    const parsed = new Midi(compositionToMultiTrackMidi(composition));

    // Should default to piano (GM program 0)
    expect(parsed.tracks[1].instrument.number).toBe(0);
    expect(parsed.tracks[1].notes.length).toBe(1);
  });

  it('should keep notes separate per track (not merged)', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-1',
        name: 'Piano',
        instrumentId: 'piano',
        elements: [
          createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
          createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        ],
      },
      {
        id: 'track-2',
        name: 'Violin',
        instrumentId: 'violin',
        elements: [
          createNote({ step: 'A', octave: 4 }, { numerator: 1, denominator: 4 }),
        ],
      },
    ]);

    const parsed = new Midi(compositionToMultiTrackMidi(composition));

    // Piano track has 2 notes
    expect(parsed.tracks[1].notes.length).toBe(2);
    expect(parsed.tracks[1].notes.map(n => n.midi).sort((a, b) => a - b)).toEqual([60, 62]);

    // Violin track has 1 note
    expect(parsed.tracks[2].notes.length).toBe(1);
    expect(parsed.tracks[2].notes[0].midi).toBe(69);
  });

  it('backward compatibility: compositionToMidi still produces a single note track', () => {
    const composition = compositionWithMultiTracks([
      {
        id: 'track-1',
        name: 'Piano',
        instrumentId: 'piano',
        elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
      {
        id: 'track-2',
        name: 'Violin',
        instrumentId: 'violin',
        elements: [createNote({ step: 'A', octave: 4 }, { numerator: 1, denominator: 4 })],
      },
    ]);

    const parsed = new Midi(compositionToMidi(composition));

    // compositionToMidi merges all tracks into one note track
    // Total tracks: 1 meta + 1 note = 2
    expect(parsed.tracks.length).toBe(2);

    // The single note track should contain notes from both composition tracks
    const noteTrack = parsed.tracks.find(t => t.notes.length > 0);
    expect(noteTrack).toBeDefined();
    expect(noteTrack!.notes.length).toBe(2);
    expect(noteTrack!.notes.map(n => n.midi).sort((a, b) => a - b)).toEqual([60, 69]);
  });

  it('should skip channel 9 for non-drum tracks when many tracks exist', () => {
    // Create 12 non-drum tracks to test channel assignment beyond channel 8
    const trackDefs = [];
    const instruments = [
      'piano', 'violin', 'viola', 'cello', 'flute', 'clarinet',
      'trumpet', 'trombone', 'oboe', 'bassoon', 'french-horn', 'tuba'
    ];

    for (let i = 0; i < 12; i++) {
      trackDefs.push({
        id: `track-${i}`,
        name: `Track ${i + 1}`,
        instrumentId: instruments[i],
        elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
      });
    }

    const composition = compositionWithMultiTracks(trackDefs);
    const parsed = new Midi(compositionToMultiTrackMidi(composition));

    // Collect all assigned channels (skip meta track at index 0)
    const channels = parsed.tracks.slice(1).map(t => t.channel);

    // No non-drum track should use channel 9
    expect(channels).not.toContain(9);

    // Channels 0-8 should be used for first 9 tracks
    for (let i = 0; i < 9; i++) {
      expect(channels[i]).toBe(i);
    }
    // Tracks 9-11 should use channels 10-12 (skipping 9)
    expect(channels[9]).toBe(10);
    expect(channels[10]).toBe(11);
    expect(channels[11]).toBe(12);
  });
});
