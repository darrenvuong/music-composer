import { getElementBeatPosition } from '../utilities/beatCalculation';
import type { Composition, TimeSignature, Measure, Note, Rest, Tuplet } from 'types';

/**
 * Helper to create a minimal composition for testing beat position calculation.
 * Creates a single track/stave/voice structure with the provided measures.
 */
function createTestComposition(
  measures: Measure[],
  timeSignature: TimeSignature = { numerator: 4, denominator: 4 }
): Composition {
  return {
    schemaVersion: 1,
    id: 'test-composition',
    title: 'Test',
    timeSignature,
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [
      {
        id: 'track-1',
        name: 'Test Track',
        staves: [
          {
            id: 'stave-1',
            clef: 'treble',
            voices: [
              {
                id: 'voice-1',
                measures,
              },
            ],
          },
        ],
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Helper to create a simple measure with elements.
 */
function createMeasure(number: number, elements: (Note | Rest | Tuplet)[]): Measure {
  return {
    id: `measure-${number}`,
    number,
    elements,
  };
}

/**
 * Helper to create a note element.
 */
function createNote(id: string, duration: { numerator: number; denominator: number }, startBeat?: number): Note {
  return {
    id,
    type: 'note',
    pitch: { step: 'C', octave: 4 },
    duration,
    ...(startBeat !== undefined && { startBeat }),
  };
}

/**
 * Helper to create a rest element.
 */
function createRest(id: string, duration: { numerator: number; denominator: number }): Rest {
  return {
    id,
    type: 'rest',
    duration,
  };
}

/**
 * Helper to create a tuplet.
 */
function createTuplet(
  id: string,
  ratio: { actual: number; normal: number },
  elements: Note[]
): Tuplet {
  return {
    id,
    type: 'tuplet',
    ratio,
    elements,
  };
}

describe('getElementBeatPosition', () => {
  describe('simple notes', () => {
    it('returns 0 for first element in measure', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-1')).toBe(0);
    });

    it('returns correct beat after one quarter note', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 4 }),
        createNote('note-2', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-2')).toBe(1);
    });

    it('returns correct beat after two quarter notes', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 4 }),
        createNote('note-2', { numerator: 1, denominator: 4 }),
        createNote('note-3', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-3')).toBe(2);
    });

    it('returns correct beat after a half note', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 2 }),
        createNote('note-2', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-2')).toBe(2);
    });

    it('returns correct beat after eighth notes', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 8 }),
        createNote('note-2', { numerator: 1, denominator: 8 }),
        createNote('note-3', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-3')).toBe(1);
    });

    it('handles rests in beat calculation', () => {
      const measure = createMeasure(1, [
        createRest('rest-1', { numerator: 1, denominator: 4 }),
        createNote('note-1', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-1')).toBe(1);
    });
  });

  describe('multiple measures', () => {
    it('continues beat count across measures', () => {
      const measures = [
        createMeasure(1, [
          createNote('note-1', { numerator: 1, denominator: 1 }), // whole note = 4 beats
        ]),
        createMeasure(2, [
          createNote('note-2', { numerator: 1, denominator: 4 }),
        ]),
      ];
      const comp = createTestComposition(measures);
      expect(getElementBeatPosition(comp, 'note-2')).toBe(4);
    });

    it('finds element in third measure', () => {
      const measures = [
        createMeasure(1, [createNote('note-1', { numerator: 1, denominator: 1 })]), // 4 beats
        createMeasure(2, [createNote('note-2', { numerator: 1, denominator: 1 })]), // 4 beats
        createMeasure(3, [createNote('note-3', { numerator: 1, denominator: 4 })]),
      ];
      const comp = createTestComposition(measures);
      expect(getElementBeatPosition(comp, 'note-3')).toBe(8);
    });
  });

  describe('tuplet handling', () => {
    it('returns correct beat for first element in triplet', () => {
      // Triplet: 3 eighth notes in the time of 2
      const triplet = createTuplet('tuplet-1', { actual: 3, normal: 2 }, [
        createNote('trip-1', { numerator: 1, denominator: 8 }),
        createNote('trip-2', { numerator: 1, denominator: 8 }),
        createNote('trip-3', { numerator: 1, denominator: 8 }),
      ]);
      const measure = createMeasure(1, [triplet]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'trip-1')).toBe(0);
    });

    it('returns correct beat for second element in triplet', () => {
      // Triplet: 3 eighth notes in the time of 2
      // Each eighth = 0.5 beats written, but with ratio 2/3, actual = 0.5 * 2/3 = 1/3 beat
      const triplet = createTuplet('tuplet-1', { actual: 3, normal: 2 }, [
        createNote('trip-1', { numerator: 1, denominator: 8 }),
        createNote('trip-2', { numerator: 1, denominator: 8 }),
        createNote('trip-3', { numerator: 1, denominator: 8 }),
      ]);
      const measure = createMeasure(1, [triplet]);
      const comp = createTestComposition([measure]);
      const beat = getElementBeatPosition(comp, 'trip-2');
      expect(beat).toBeCloseTo(1 / 3, 10);
    });

    it('returns correct beat for third element in triplet', () => {
      const triplet = createTuplet('tuplet-1', { actual: 3, normal: 2 }, [
        createNote('trip-1', { numerator: 1, denominator: 8 }),
        createNote('trip-2', { numerator: 1, denominator: 8 }),
        createNote('trip-3', { numerator: 1, denominator: 8 }),
      ]);
      const measure = createMeasure(1, [triplet]);
      const comp = createTestComposition([measure]);
      const beat = getElementBeatPosition(comp, 'trip-3');
      expect(beat).toBeCloseTo(2 / 3, 10);
    });

    it('returns correct beat for element after tuplet', () => {
      // Triplet eighth notes = 1 beat total (3 eighths * 2/3 = 2 eighths = 1 beat)
      const triplet = createTuplet('tuplet-1', { actual: 3, normal: 2 }, [
        createNote('trip-1', { numerator: 1, denominator: 8 }),
        createNote('trip-2', { numerator: 1, denominator: 8 }),
        createNote('trip-3', { numerator: 1, denominator: 8 }),
      ]);
      const measure = createMeasure(1, [
        triplet,
        createNote('note-after', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-after')).toBe(1);
    });

    it('handles note before triplet', () => {
      const triplet = createTuplet('tuplet-1', { actual: 3, normal: 2 }, [
        createNote('trip-1', { numerator: 1, denominator: 8 }),
        createNote('trip-2', { numerator: 1, denominator: 8 }),
        createNote('trip-3', { numerator: 1, denominator: 8 }),
      ]);
      const measure = createMeasure(1, [
        createNote('note-before', { numerator: 1, denominator: 4 }),
        triplet,
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'trip-1')).toBe(1);
    });

    it('handles quintuplet (5 in time of 4)', () => {
      // Quintuplet: 5 sixteenth notes in time of 4
      // Each sixteenth = 0.25 beats, with ratio 4/5, actual = 0.25 * 4/5 = 0.2 beats
      const quintuplet = createTuplet('quint-1', { actual: 5, normal: 4 }, [
        createNote('q-1', { numerator: 1, denominator: 16 }),
        createNote('q-2', { numerator: 1, denominator: 16 }),
        createNote('q-3', { numerator: 1, denominator: 16 }),
        createNote('q-4', { numerator: 1, denominator: 16 }),
        createNote('q-5', { numerator: 1, denominator: 16 }),
      ]);
      const measure = createMeasure(1, [quintuplet]);
      const comp = createTestComposition([measure]);
      const beat = getElementBeatPosition(comp, 'q-3');
      expect(beat).toBeCloseTo(0.4, 10); // Third element: 2 * 0.2 = 0.4 beats
    });
  });

  describe('startBeat property (MIDI import)', () => {
    it('uses startBeat if present on element', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 4 }, 0),
        createNote('note-2', { numerator: 1, denominator: 4 }, 1.5), // Explicit startBeat
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'note-2')).toBe(1.5);
    });

    it('uses startBeat for tuplet element if present', () => {
      const triplet = createTuplet('tuplet-1', { actual: 3, normal: 2 }, [
        createNote('trip-1', { numerator: 1, denominator: 8 }, 0),
        createNote('trip-2', { numerator: 1, denominator: 8 }, 0.35), // Explicit startBeat
        createNote('trip-3', { numerator: 1, denominator: 8 }),
      ]);
      const measure = createMeasure(1, [triplet]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'trip-2')).toBe(0.35);
    });
  });

  describe('null/missing cases', () => {
    it('returns null for non-existent element ID', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'nonexistent')).toBeNull();
    });

    it('returns null when composition is null', () => {
      expect(getElementBeatPosition(null as unknown as Composition, 'any-id')).toBeNull();
    });

    it('returns null when composition is undefined', () => {
      expect(getElementBeatPosition(undefined as unknown as Composition, 'any-id')).toBeNull();
    });

    it('returns null for empty measures', () => {
      const measure = createMeasure(1, []);
      const comp = createTestComposition([measure]);
      expect(getElementBeatPosition(comp, 'any-id')).toBeNull();
    });

    it('returns null when no tracks exist', () => {
      const comp: Composition = {
        schemaVersion: 1,
        id: 'test',
        title: 'Test',
        timeSignature: { numerator: 4, denominator: 4 },
        keySignature: { fifths: 0, mode: 'major' },
        tracks: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      expect(getElementBeatPosition(comp, 'any-id')).toBeNull();
    });
  });

  describe('different time signatures', () => {
    it('calculates correctly in 3/4 time', () => {
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 4 }),
        createNote('note-2', { numerator: 1, denominator: 4 }),
        createNote('note-3', { numerator: 1, denominator: 4 }),
      ]);
      const comp = createTestComposition([measure], { numerator: 3, denominator: 4 });
      expect(getElementBeatPosition(comp, 'note-2')).toBe(1);
      expect(getElementBeatPosition(comp, 'note-3')).toBe(2);
    });

    it('calculates correctly in 6/8 time', () => {
      // In 6/8, each eighth note = 1 beat (denominator is 8)
      const measure = createMeasure(1, [
        createNote('note-1', { numerator: 1, denominator: 8 }),
        createNote('note-2', { numerator: 1, denominator: 8 }),
        createNote('note-3', { numerator: 1, denominator: 8 }),
      ]);
      const comp = createTestComposition([measure], { numerator: 6, denominator: 8 });
      expect(getElementBeatPosition(comp, 'note-2')).toBe(1);
      expect(getElementBeatPosition(comp, 'note-3')).toBe(2);
    });
  });
});
