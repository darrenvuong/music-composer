/**
 * Stress Tests — Benchmark MIDI Generators
 *
 * Wires the 17 benchmark MIDI generators into the transcription pipeline
 * to verify none of them crash and all produce reasonable note counts.
 * These generators target edge cases: dynamics, pedal, polyphony, tempo,
 * articulation, and extreme registers.
 */

import { ALL_GENERATORS } from 'benchmarks/midi/generators';
import { transcribeMidi } from '../../transcriber';

/**
 * Expected minimum note counts per generator.
 * Derived from each generator's implementation.
 * transcribeMidi should extract at least 80% of these.
 */
const EXPECTED_MIN_NOTES: Record<string, number> = {
  'dynamics-range': 7,
  'crescendo-decrescendo': 32,
  'subito-dynamics': 32,
  'long-pedal-span': 32,
  'pedal-across-chords': 12,
  'half-pedal': 27,
  'dense-polyphony': 30,
  'thick-chords': 49,
  'rapid-arpeggios': 128,
  'accelerando': 32,
  'ritardando': 32,
  'abrupt-tempo-shifts': 32,
  'trills-tremolos': 224,
  'rapid-repeated-notes': 64,
  'silence-gaps': 6,
  'extreme-registers': 7,
  'max-velocity': 16,
};

describe('Stress Tests — Benchmark Generators', () => {
  for (const entry of ALL_GENERATORS) {
    describe(entry.name, () => {
      it(`transcribes without crashing: ${entry.description}`, () => {
        const buffer = entry.midi.toArray().buffer;

        // Must not throw
        const result = transcribeMidi(buffer);

        // Must extract notes
        expect(result.parsed.notes.length).toBeGreaterThan(0);

        // Must extract at least 80% of expected minimum
        const expectedMin = EXPECTED_MIN_NOTES[entry.name];
        if (expectedMin !== undefined) {
          const threshold = Math.floor(expectedMin * 0.8);
          console.log(
            `${entry.name}: ${result.parsed.notes.length} notes (expected >= ${threshold}, min ${expectedMin})`
          );
          expect(result.parsed.notes.length).toBeGreaterThanOrEqual(threshold);
        }
      });
    });
  }
});
