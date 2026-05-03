/**
 * DAW Compatibility Tests
 *
 * Validates SMF (Standard MIDI File) invariants that DAWs require.
 * Header/track-count/channel-assignment basics are covered in
 * MidiExporter.test.ts; this file focuses on the structural rules
 * (PPQ, channel ranges, value ranges, ordering) that aren't asserted
 * elsewhere.
 */

import { compositionToMidi, compositionToMultiTrackMidi } from '../../MidiExporter';
import { Midi } from '@tonejs/midi';
import {
  createNote,
  compositionWithElements,
  compositionWithMultiTracks,
} from '../testHelpers';

function parseMidi(buffer: ArrayBuffer): InstanceType<typeof Midi> {
  return new Midi(new Uint8Array(buffer));
}

describe('DAW Compatibility', () => {
  describe('SMF header invariants', () => {
    it('uses standard PPQ of 480', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const midi = parseMidi(compositionToMidi(composition));
      expect(midi.header.ppq).toBe(480);
    });

    it('exports a parseable MIDI Type 1 file with multiple tracks', () => {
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
          elements: [createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 2 })],
        },
      ]);

      const midi = parseMidi(compositionToMultiTrackMidi(composition));
      expect(midi.header).toBeDefined();
      expect(midi.tracks.length).toBeGreaterThan(0);
    });
  });

  describe('Channel assignment', () => {
    it('non-drum tracks avoid channel 9', () => {
      const composition = compositionWithMultiTracks([
        { id: 'track-1', name: 'Piano',  instrumentId: 'piano',  elements: [createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 })] },
        { id: 'track-2', name: 'Violin', instrumentId: 'violin', elements: [createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 })] },
        { id: 'track-3', name: 'Flute',  instrumentId: 'flute',  elements: [createNote({ step: 'G', octave: 5 }, { numerator: 1, denominator: 4 })] },
      ]);

      const midi = parseMidi(compositionToMultiTrackMidi(composition));
      const tracksWithNotes = midi.tracks.filter((t) => t.notes.length > 0);
      for (const track of tracksWithNotes) {
        expect(track.channel).not.toBe(9);
      }
    });
  });

  describe('Event correctness', () => {
    it('note velocities normalize to (0, 1]', () => {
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

      const midi = parseMidi(compositionToMultiTrackMidi(composition));
      for (const track of midi.tracks) {
        for (const note of track.notes) {
          expect(note.velocity).toBeGreaterThan(0);
          expect(note.velocity).toBeLessThanOrEqual(1);
        }
      }
    });

    it('note durations are positive and onset times non-negative', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 8 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 2 }),
      ]);

      const midi = parseMidi(compositionToMidi(composition));
      for (const track of midi.tracks) {
        for (const note of track.notes) {
          expect(note.duration).toBeGreaterThan(0);
          expect(note.time).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('notes are emitted in non-decreasing onset order within a track', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'F', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const midi = parseMidi(compositionToMidi(composition));
      for (const track of midi.tracks) {
        for (let i = 1; i < track.notes.length; i++) {
          expect(track.notes[i].time).toBeGreaterThanOrEqual(track.notes[i - 1].time);
        }
      }
    });
  });
});
