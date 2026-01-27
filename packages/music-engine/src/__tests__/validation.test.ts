import {
  validateMeasure,
  getMeasureDuration,
  validateVoiceMeasures,
} from '../validation';
import { createNote, createRest, createTuplet, createMeasure, pitch } from '../factories';
import { QUARTER_NOTE, EIGHTH_NOTE, HALF_NOTE } from '../duration';
import type { TimeSignature } from 'types';

const TIME_4_4: TimeSignature = { numerator: 4, denominator: 4 };
const TIME_3_4: TimeSignature = { numerator: 3, denominator: 4 };
const TIME_6_8: TimeSignature = { numerator: 6, denominator: 8 };

describe('Measure Validation', () => {
  describe('validateMeasure', () => {
    it('validates a complete 4/4 measure with four quarter notes', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4)),
        createNote(pitch('D', 4)),
        createNote(pitch('E', 4)),
        createNote(pitch('F', 4)),
      ]);

      const result = validateMeasure(measure, TIME_4_4);

      expect(result.isValid).toBe(true);
      expect(result.isComplete).toBe(true);
      expect(result.message).toBe('Measure is complete');
    });

    it('detects incomplete measure', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4)),
        createNote(pitch('D', 4)),
        createNote(pitch('E', 4)),
        // Missing one quarter note
      ]);

      const result = validateMeasure(measure, TIME_4_4);

      expect(result.isValid).toBe(false);
      expect(result.isComplete).toBe(false);
      expect(result.isOverfilled).toBe(false);
    });

    it('detects overfilled measure', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4)),
        createNote(pitch('D', 4)),
        createNote(pitch('E', 4)),
        createNote(pitch('F', 4)),
        createNote(pitch('G', 4)), // Extra note
      ]);

      const result = validateMeasure(measure, TIME_4_4);

      expect(result.isValid).toBe(false);
      expect(result.isOverfilled).toBe(true);
    });

    it('validates 3/4 measure correctly', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4)),
        createNote(pitch('D', 4)),
        createNote(pitch('E', 4)),
      ]);

      const result = validateMeasure(measure, TIME_3_4);
      expect(result.isValid).toBe(true);
    });

    it('validates 6/8 measure with six eighth notes', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4), EIGHTH_NOTE),
        createNote(pitch('D', 4), EIGHTH_NOTE),
        createNote(pitch('E', 4), EIGHTH_NOTE),
        createNote(pitch('F', 4), EIGHTH_NOTE),
        createNote(pitch('G', 4), EIGHTH_NOTE),
        createNote(pitch('A', 4), EIGHTH_NOTE),
      ]);

      const result = validateMeasure(measure, TIME_6_8);
      expect(result.isValid).toBe(true);
    });

    it('validates measure with rests', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4)),
        createRest(QUARTER_NOTE),
        createNote(pitch('E', 4)),
        createRest(QUARTER_NOTE),
      ]);

      const result = validateMeasure(measure, TIME_4_4);
      expect(result.isValid).toBe(true);
    });

    it('validates measure with half notes', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4), HALF_NOTE),
        createNote(pitch('E', 4), HALF_NOTE),
      ]);

      const result = validateMeasure(measure, TIME_4_4);
      expect(result.isValid).toBe(true);
    });

    it('validates empty measure as incomplete', () => {
      const measure = createMeasure(1, []);

      const result = validateMeasure(measure, TIME_4_4);

      expect(result.isValid).toBe(false);
      expect(result.isComplete).toBe(false);
    });
  });

  describe('Tuplet validation', () => {
    it('validates triplet: 3 eighth notes in space of 2', () => {
      // A triplet of 3 eighth notes has effective duration of 1 quarter note (2/8)
      const triplet = createTuplet(
        [
          createNote(pitch('C', 4), EIGHTH_NOTE),
          createNote(pitch('D', 4), EIGHTH_NOTE),
          createNote(pitch('E', 4), EIGHTH_NOTE),
        ],
        { actual: 3, normal: 2 }
      );

      // Complete measure: triplet (1/4) + three quarter notes
      const measure = createMeasure(1, [
        triplet,
        createNote(pitch('F', 4)),
        createNote(pitch('G', 4)),
        createNote(pitch('A', 4)),
      ]);

      const result = validateMeasure(measure, TIME_4_4);
      expect(result.isValid).toBe(true);
    });

    it('validates quintuplet: 5 sixteenth notes in space of 4', () => {
      const sixteenth = { numerator: 1, denominator: 16 };
      const quintuplet = createTuplet(
        [
          createNote(pitch('C', 4), sixteenth),
          createNote(pitch('D', 4), sixteenth),
          createNote(pitch('E', 4), sixteenth),
          createNote(pitch('F', 4), sixteenth),
          createNote(pitch('G', 4), sixteenth),
        ],
        { actual: 5, normal: 4 }
      );

      // Quintuplet = 4 sixteenths = 1 quarter
      // Complete measure: quintuplet + 3 quarter notes
      const measure = createMeasure(1, [
        quintuplet,
        createNote(pitch('A', 4)),
        createNote(pitch('B', 4)),
        createNote(pitch('C', 5)),
      ]);

      const result = validateMeasure(measure, TIME_4_4);
      expect(result.isValid).toBe(true);
    });

    it('detects incomplete measure with tuplet', () => {
      const triplet = createTuplet(
        [
          createNote(pitch('C', 4), EIGHTH_NOTE),
          createNote(pitch('D', 4), EIGHTH_NOTE),
          createNote(pitch('E', 4), EIGHTH_NOTE),
        ],
        { actual: 3, normal: 2 }
      );

      // Triplet = 1/4, so we need 3 more quarters for 4/4
      // Only provide 2 quarters -> incomplete
      const measure = createMeasure(1, [
        triplet,
        createNote(pitch('F', 4)),
        createNote(pitch('G', 4)),
      ]);

      const result = validateMeasure(measure, TIME_4_4);
      expect(result.isValid).toBe(false);
      expect(result.isComplete).toBe(false);
    });

    it('validates duplet: 2 notes in space of 3', () => {
      // Duplet (2:3): 2 quarter notes play in space of 3 quarter notes
      const duplet = createTuplet(
        [
          createNote(pitch('C', 4), QUARTER_NOTE),
          createNote(pitch('D', 4), QUARTER_NOTE),
        ],
        { actual: 2, normal: 3 }
      );

      // Duplet = 3/4 (3 quarter note duration)
      // Complete 4/4 measure: duplet (3/4) + one quarter
      const measure = createMeasure(1, [
        duplet,
        createNote(pitch('E', 4)),
      ]);

      const result = validateMeasure(measure, TIME_4_4);
      expect(result.isValid).toBe(true);
    });
  });

  describe('getMeasureDuration', () => {
    it('calculates duration with mixed note values', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4), HALF_NOTE), // 1/2
        createNote(pitch('D', 4), QUARTER_NOTE), // 1/4
        createNote(pitch('E', 4), EIGHTH_NOTE), // 1/8
        createNote(pitch('F', 4), EIGHTH_NOTE), // 1/8
      ]);

      const duration = getMeasureDuration(measure);
      // 1/2 + 1/4 + 1/8 + 1/8 = 4/8 + 2/8 + 1/8 + 1/8 = 8/8 = 1
      expect(duration.valueOf()).toBe(1);
    });

    it('calculates empty measure as zero', () => {
      const measure = createMeasure(1, []);
      const duration = getMeasureDuration(measure);
      expect(duration.valueOf()).toBe(0);
    });

    it('calculates measure with only rests', () => {
      const measure = createMeasure(1, [
        createRest(QUARTER_NOTE),
        createRest(QUARTER_NOTE),
        createRest(HALF_NOTE),
      ]);

      const duration = getMeasureDuration(measure);
      expect(duration.valueOf()).toBe(1);
    });
  });

  describe('validateVoiceMeasures', () => {
    it('validates all measures in a voice', () => {
      const measures = [
        createMeasure(1, [
          createNote(pitch('C', 4)),
          createNote(pitch('D', 4)),
          createNote(pitch('E', 4)),
          createNote(pitch('F', 4)),
        ]),
        createMeasure(2, [
          createNote(pitch('G', 4)),
          createNote(pitch('A', 4)),
          createNote(pitch('B', 4)),
          createNote(pitch('C', 5)),
        ]),
      ];

      const results = validateVoiceMeasures(measures, TIME_4_4);

      expect(results).toHaveLength(2);
      expect(results[0].isValid).toBe(true);
      expect(results[1].isValid).toBe(true);
    });

    it('respects per-measure time signature override', () => {
      const measures = [
        createMeasure(1, [
          createNote(pitch('C', 4)),
          createNote(pitch('D', 4)),
          createNote(pitch('E', 4)),
          createNote(pitch('F', 4)),
        ]),
        // Second measure has 3/4 time signature
        createMeasure(2, [
          createNote(pitch('G', 4)),
          createNote(pitch('A', 4)),
          createNote(pitch('B', 4)),
        ], TIME_3_4),
      ];

      const results = validateVoiceMeasures(measures, TIME_4_4);

      expect(results[0].isValid).toBe(true);
      expect(results[1].isValid).toBe(true); // Uses 3/4, not 4/4
    });

    it('detects invalid measures in sequence', () => {
      const measures = [
        createMeasure(1, [
          createNote(pitch('C', 4)),
          createNote(pitch('D', 4)),
          createNote(pitch('E', 4)),
          createNote(pitch('F', 4)),
        ]),
        createMeasure(2, [
          createNote(pitch('G', 4)),
          // Missing notes - incomplete
        ]),
        createMeasure(3, [
          createNote(pitch('A', 4)),
          createNote(pitch('B', 4)),
          createNote(pitch('C', 5)),
          createNote(pitch('D', 5)),
        ]),
      ];

      const results = validateVoiceMeasures(measures, TIME_4_4);

      expect(results).toHaveLength(3);
      expect(results[0].isValid).toBe(true);
      expect(results[1].isValid).toBe(false);
      expect(results[2].isValid).toBe(true);
    });

    it('returns empty array for empty measures list', () => {
      const results = validateVoiceMeasures([], TIME_4_4);
      expect(results).toHaveLength(0);
    });
  });
});
