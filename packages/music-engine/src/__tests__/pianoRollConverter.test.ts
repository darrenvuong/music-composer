import {
  compositionNotesToPianoRoll,
  pianoRollToCompositionNotes,
  type PianoRollNote,
} from '../pianoRoll/pianoRollConverter';
import type { Measure, Chord, Note } from 'types';

describe('pianoRollConverter', () => {
  describe('compositionNotesToPianoRoll', () => {
    it('converts a single note', () => {
      const measures: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'n1',
              type: 'note',
              pitch: { step: 'C', octave: 4 },
              duration: { numerator: 1, denominator: 4 },
              velocity: 80,
            },
          ],
        },
      ];

      const result = compositionNotesToPianoRoll(measures, 4);
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'n1',
        midiNote: 60, // C4
        startBeat: 0,
        durationBeats: 1,
        velocity: 80,
      });
    });

    it('converts a chord into separate PianoRollNotes', () => {
      const measures: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'c1',
              type: 'chord',
              duration: { numerator: 1, denominator: 4 },
              velocity: 90,
              notes: [
                { pitch: { step: 'C', octave: 4 } },
                { pitch: { step: 'E', octave: 4 } },
                { pitch: { step: 'G', octave: 4 } },
              ],
            } as Chord,
          ],
        },
      ];

      const result = compositionNotesToPianoRoll(measures, 4);
      expect(result).toHaveLength(3);
      expect(result[0].midiNote).toBe(60); // C4
      expect(result[1].midiNote).toBe(64); // E4
      expect(result[2].midiNote).toBe(67); // G4
      // All share the same start beat and duration
      expect(result.every(n => n.startBeat === 0)).toBe(true);
      expect(result.every(n => n.durationBeats === 1)).toBe(true);
    });

    it('generates unique IDs for each chord note', () => {
      const measures: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'c1',
              type: 'chord',
              duration: { numerator: 1, denominator: 4 },
              velocity: 90,
              notes: [
                { pitch: { step: 'C', octave: 4 } },
                { pitch: { step: 'E', octave: 4 } },
                { pitch: { step: 'G', octave: 4 } },
              ],
            } as Chord,
          ],
        },
      ];

      const result = compositionNotesToPianoRoll(measures, 4);
      const ids = result.map(n => n.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('skips rests', () => {
      const measures: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'r1',
              type: 'rest',
              duration: { numerator: 1, denominator: 4 },
            },
            {
              id: 'n1',
              type: 'note',
              pitch: { step: 'D', octave: 4 },
              duration: { numerator: 1, denominator: 4 },
              velocity: 80,
            },
          ],
        },
      ];

      const result = compositionNotesToPianoRoll(measures, 4);
      expect(result).toHaveLength(1);
      expect(result[0].startBeat).toBe(1); // After the quarter rest
    });

    it('handles multiple measures', () => {
      const measures: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'n1',
              type: 'note',
              pitch: { step: 'C', octave: 4 },
              duration: { numerator: 1, denominator: 4 },
            },
          ],
        },
        {
          id: 'm2',
          number: 2,
          elements: [
            {
              id: 'n2',
              type: 'note',
              pitch: { step: 'D', octave: 4 },
              duration: { numerator: 1, denominator: 4 },
            },
          ],
        },
      ];

      const result = compositionNotesToPianoRoll(measures, 4);
      expect(result).toHaveLength(2);
      expect(result[0].startBeat).toBe(0);
      expect(result[1].startBeat).toBe(4); // Start of measure 2
    });
  });

  describe('pianoRollToCompositionNotes', () => {
    it('converts a single note back to a measure', () => {
      const prNotes: PianoRollNote[] = [
        { id: 'n1', midiNote: 60, startBeat: 0, durationBeats: 1, velocity: 80 },
      ];

      const measures = pianoRollToCompositionNotes(prNotes, 4, 1);
      expect(measures).toHaveLength(1);
      expect(measures[0].elements).toHaveLength(1);

      const el = measures[0].elements[0] as Note;
      expect(el.type).toBe('note');
      expect(el.pitch).toEqual({ step: 'C', octave: 4, alter: 0 });
    });

    it('groups simultaneous notes with same duration into a chord', () => {
      const prNotes: PianoRollNote[] = [
        { id: 'n1', midiNote: 60, startBeat: 0, durationBeats: 1, velocity: 90 },
        { id: 'n2', midiNote: 64, startBeat: 0, durationBeats: 1, velocity: 90 },
        { id: 'n3', midiNote: 67, startBeat: 0, durationBeats: 1, velocity: 90 },
      ];

      const measures = pianoRollToCompositionNotes(prNotes, 4, 1);
      expect(measures[0].elements).toHaveLength(1);

      const chord = measures[0].elements[0] as Chord;
      expect(chord.type).toBe('chord');
      expect(chord.notes).toHaveLength(3);
      expect(chord.notes[0].pitch).toEqual({ step: 'C', octave: 4, alter: 0 });
      expect(chord.notes[1].pitch).toEqual({ step: 'E', octave: 4, alter: 0 });
      expect(chord.notes[2].pitch).toEqual({ step: 'G', octave: 4, alter: 0 });
      expect(chord.duration).toEqual({ numerator: 1, denominator: 4 });
    });

    it('does NOT group notes with different durations', () => {
      const prNotes: PianoRollNote[] = [
        { id: 'n1', midiNote: 60, startBeat: 0, durationBeats: 1, velocity: 80 },
        { id: 'n2', midiNote: 64, startBeat: 0, durationBeats: 2, velocity: 80 },
      ];

      const measures = pianoRollToCompositionNotes(prNotes, 4, 1);
      expect(measures[0].elements).toHaveLength(2);
      expect(measures[0].elements[0].type).toBe('note');
      expect(measures[0].elements[1].type).toBe('note');
    });

    it('does NOT group notes at different start beats', () => {
      const prNotes: PianoRollNote[] = [
        { id: 'n1', midiNote: 60, startBeat: 0, durationBeats: 1, velocity: 80 },
        { id: 'n2', midiNote: 64, startBeat: 1, durationBeats: 1, velocity: 80 },
      ];

      const measures = pianoRollToCompositionNotes(prNotes, 4, 1);
      expect(measures[0].elements).toHaveLength(2);
      expect(measures[0].elements[0].type).toBe('note');
      expect(measures[0].elements[1].type).toBe('note');
    });

    it('places notes into correct measures', () => {
      const prNotes: PianoRollNote[] = [
        { id: 'n1', midiNote: 60, startBeat: 0, durationBeats: 1, velocity: 80 },
        { id: 'n2', midiNote: 62, startBeat: 5, durationBeats: 1, velocity: 80 },
      ];

      const measures = pianoRollToCompositionNotes(prNotes, 4, 2);
      expect(measures[0].elements).toHaveLength(1);
      expect(measures[1].elements).toHaveLength(1);
    });

    it('preserves element order within a measure', () => {
      const prNotes: PianoRollNote[] = [
        { id: 'n1', midiNote: 60, startBeat: 2, durationBeats: 1, velocity: 80 },
        { id: 'n2', midiNote: 62, startBeat: 0, durationBeats: 1, velocity: 80 },
        { id: 'n3', midiNote: 64, startBeat: 1, durationBeats: 1, velocity: 80 },
      ];

      const measures = pianoRollToCompositionNotes(prNotes, 4, 1);
      const elements = measures[0].elements as Note[];
      expect(elements).toHaveLength(3);
      // Should be sorted by start beat
      expect(elements[0].pitch.step).toBe('D'); // beat 0
      expect(elements[1].pitch.step).toBe('E'); // beat 1
      expect(elements[2].pitch.step).toBe('C'); // beat 2
    });
  });

  describe('round-trip: composition -> pianoRoll -> composition', () => {
    it('preserves a chord through round-trip', () => {
      const original: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'c1',
              type: 'chord',
              duration: { numerator: 1, denominator: 4 },
              velocity: 90,
              notes: [
                { pitch: { step: 'C', octave: 4 } },
                { pitch: { step: 'E', octave: 4 } },
                { pitch: { step: 'G', octave: 4 } },
              ],
            } as Chord,
          ],
        },
      ];

      const pianoRoll = compositionNotesToPianoRoll(original, 4);
      expect(pianoRoll).toHaveLength(3);

      const restored = pianoRollToCompositionNotes(pianoRoll, 4, 1);
      expect(restored[0].elements).toHaveLength(1);

      const chord = restored[0].elements[0] as Chord;
      expect(chord.type).toBe('chord');
      expect(chord.notes).toHaveLength(3);
      expect(chord.notes.map(n => n.pitch.step)).toEqual(['C', 'E', 'G']);
    });

    it('preserves mixed notes and chords through round-trip', () => {
      const original: Measure[] = [
        {
          id: 'm1',
          number: 1,
          elements: [
            {
              id: 'n1',
              type: 'note',
              pitch: { step: 'A', octave: 3 },
              duration: { numerator: 1, denominator: 4 },
              velocity: 70,
            },
            {
              id: 'c1',
              type: 'chord',
              duration: { numerator: 1, denominator: 4 },
              velocity: 90,
              notes: [
                { pitch: { step: 'C', octave: 4 } },
                { pitch: { step: 'E', octave: 4 } },
              ],
            } as Chord,
          ],
        },
      ];

      const pianoRoll = compositionNotesToPianoRoll(original, 4);
      expect(pianoRoll).toHaveLength(3); // 1 note + 2 chord notes

      const restored = pianoRollToCompositionNotes(pianoRoll, 4, 1);
      expect(restored[0].elements).toHaveLength(2);
      expect(restored[0].elements[0].type).toBe('note'); // A3 at beat 0
      expect(restored[0].elements[1].type).toBe('chord'); // C4+E4 at beat 1
    });
  });
});
