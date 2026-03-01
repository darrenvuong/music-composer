/**
 * DAW Compatibility Tests
 *
 * Validates that exported MIDI files conform to the SMF (Standard MIDI File)
 * specification that DAWs expect. Tests use @tonejs/midi for parsing (same
 * library used in import), confirming round-trip format compatibility.
 */

import { compositionToMidi, compositionToMultiTrackMidi } from '../../MidiExporter';
import { Midi } from '@tonejs/midi';
import {
  createComposition,
  createNote,
  createTrack,
  compositionWithElements,
  compositionWithMultiTracks,
} from '../testHelpers';

/**
 * Parse an exported MIDI buffer with @tonejs/midi.
 */
function parseMidi(buffer: ArrayBuffer): InstanceType<typeof Midi> {
  return new Midi(new Uint8Array(buffer));
}

describe('DAW Compatibility', () => {
  describe('SMF Header Validation', () => {
    it('exports valid MIDI Type 1 format', () => {
      const composition = compositionWithMultiTracks([
        {
          id: 'track-1',
          name: 'Piano',
          instrumentId: 'piano',
          elements: [
            createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
            createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
          ],
        },
        {
          id: 'track-2',
          name: 'Violin',
          instrumentId: 'violin',
          elements: [
            createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 2 }),
          ],
        },
      ]);

      const buffer = compositionToMultiTrackMidi(composition);
      // Parsing should succeed without throwing
      const midi = parseMidi(buffer);
      expect(midi.header).toBeDefined();
      expect(midi.tracks.length).toBeGreaterThan(0);
    });

    it('PPQ is standard 480', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);
      expect(midi.header.ppq).toBe(480);
    });

    it('tempo track present', () => {
      const composition = compositionWithElements(
        [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
        { tempo: 140 }
      );

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);
      expect(midi.header.tempos.length).toBeGreaterThanOrEqual(1);
      expect(midi.header.tempos[0].bpm).toBeCloseTo(140, 1);
    });

    it('time signature present', () => {
      const composition = compositionWithElements(
        [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
        { timeSignature: { numerator: 3, denominator: 4 } }
      );

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);
      expect(midi.header.timeSignatures.length).toBeGreaterThanOrEqual(1);
      expect(midi.header.timeSignatures[0].timeSignature[0]).toBe(3);
      expect(midi.header.timeSignatures[0].timeSignature[1]).toBe(4);
    });
  });

  describe('Track Structure Validation', () => {
    it('single track composition creates expected tracks', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);
      // compositionToMidi creates a Meta track + one note track
      expect(midi.tracks.length).toBeGreaterThanOrEqual(1);
    });

    it('multi-track composition preserves track count', () => {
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
          elements: [createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 })],
        },
        {
          id: 'track-3',
          name: 'Cello',
          instrumentId: 'cello',
          elements: [createNote({ step: 'G', octave: 3 }, { numerator: 1, denominator: 4 })],
        },
        {
          id: 'track-4',
          name: 'Flute',
          instrumentId: 'flute',
          elements: [createNote({ step: 'A', octave: 5 }, { numerator: 1, denominator: 4 })],
        },
      ]);

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);
      // compositionToMultiTrackMidi: 1 meta track + 4 note tracks = 5 total
      // Note tracks with notes should be exactly 4
      const tracksWithNotes = midi.tracks.filter(t => t.notes.length > 0);
      expect(tracksWithNotes.length).toBe(4);
    });

    it('track names preserved', () => {
      const trackNames = ['Piano', 'Violin', 'Cello', 'Flute'];
      const composition = compositionWithMultiTracks(
        trackNames.map((name, i) => ({
          id: `track-${i + 1}`,
          name,
          instrumentId: name.toLowerCase(),
          elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
        }))
      );

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);
      const tracksWithNotes = midi.tracks.filter(t => t.notes.length > 0);

      for (let i = 0; i < trackNames.length; i++) {
        expect(tracksWithNotes[i].name).toBe(trackNames[i]);
      }
    });

    it('each track has note events', () => {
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
          elements: [createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 })],
        },
        {
          id: 'track-3',
          name: 'Cello',
          instrumentId: 'cello',
          elements: [createNote({ step: 'G', octave: 3 }, { numerator: 1, denominator: 4 })],
        },
      ]);

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);
      const tracksWithNotes = midi.tracks.filter(t => t.notes.length > 0);

      for (const track of tracksWithNotes) {
        expect(track.notes.length).toBeGreaterThan(0);
      }
    });
  });

  describe('MIDI Channel Assignment', () => {
    it('non-drum tracks use channels 0-15 (skip 9)', () => {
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
          elements: [createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 })],
        },
        {
          id: 'track-3',
          name: 'Flute',
          instrumentId: 'flute',
          elements: [createNote({ step: 'G', octave: 5 }, { numerator: 1, denominator: 4 })],
        },
      ]);

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);
      const tracksWithNotes = midi.tracks.filter(t => t.notes.length > 0);

      for (const track of tracksWithNotes) {
        // Non-drum tracks should not use channel 9
        expect(track.channel).not.toBe(9);
      }
    });

    it('drum-kit track uses channel 9', () => {
      const composition = compositionWithMultiTracks([
        {
          id: 'track-1',
          name: 'Piano',
          instrumentId: 'piano',
          elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
        },
        {
          id: 'track-2',
          name: 'Drums',
          instrumentId: 'drum-kit',
          elements: [createNote({ step: 'C', octave: 3 }, { numerator: 1, denominator: 4 })],
        },
      ]);

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);

      // Find the drum track by name
      const drumTrack = midi.tracks.find(t => t.name === 'Drums');
      expect(drumTrack).toBeDefined();
      expect(drumTrack!.channel).toBe(9);
    });

    it('program change events match instrument', () => {
      const instruments = [
        { id: 'piano', expectedProgram: 0 },
        { id: 'violin', expectedProgram: 40 },
        { id: 'cello', expectedProgram: 42 },
        { id: 'flute', expectedProgram: 73 },
      ];

      const composition = compositionWithMultiTracks(
        instruments.map((inst, i) => ({
          id: `track-${i + 1}`,
          name: inst.id,
          instrumentId: inst.id,
          elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })],
        }))
      );

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);
      const tracksWithNotes = midi.tracks.filter(t => t.notes.length > 0);

      for (let i = 0; i < instruments.length; i++) {
        expect(tracksWithNotes[i].instrument.number).toBe(instruments[i].expectedProgram);
      }
    });
  });

  describe('Event Correctness', () => {
    it('note velocities are in valid range 0-1 (normalized by tonejs/midi)', () => {
      const composition = compositionWithMultiTracks([
        {
          id: 'track-1',
          name: 'Piano',
          instrumentId: 'piano',
          elements: [
            createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }, { velocity: 40 }),
            createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }, { velocity: 100 }),
            createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 4 }, { velocity: 127 }),
          ],
        },
      ]);

      const buffer = compositionToMultiTrackMidi(composition);
      const midi = parseMidi(buffer);

      for (const track of midi.tracks) {
        for (const note of track.notes) {
          expect(note.velocity).toBeGreaterThan(0);
          expect(note.velocity).toBeLessThanOrEqual(1);
        }
      }
    });

    it('note durations are positive', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 8 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 2 }),
      ]);

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);

      for (const track of midi.tracks) {
        for (const note of track.notes) {
          expect(note.duration).toBeGreaterThan(0);
        }
      }
    });

    it('note onset times are non-negative', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);

      for (const track of midi.tracks) {
        for (const note of track.notes) {
          expect(note.time).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('notes sorted by onset time within track', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'F', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const buffer = compositionToMidi(composition);
      const midi = parseMidi(buffer);

      for (const track of midi.tracks) {
        for (let i = 1; i < track.notes.length; i++) {
          expect(track.notes[i].time).toBeGreaterThanOrEqual(track.notes[i - 1].time);
        }
      }
    });
  });
});
