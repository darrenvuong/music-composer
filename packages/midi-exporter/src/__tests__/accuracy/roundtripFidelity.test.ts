/**
 * Round-trip Fidelity Metrics Tests
 *
 * Extends the existing roundtrip.test.ts pattern with quantitative fidelity
 * measurements. Each test produces numeric scores (0-1) rather than just
 * pass/fail, enabling tracking of export fidelity over time.
 *
 * Flow: composition -> compositionToMidi -> parseMidiFile -> compare
 */

import { compositionToMidi } from '../../MidiExporter';
import { parseMidiFile } from 'midi-transcriber';
import type { ParsedMIDI } from 'midi-transcriber';
import type { Composition } from 'types';
import { pitchToMidi } from 'music-engine/pitchUtils';
import {
  createComposition,
  createNote,
  createChord,
  compositionWithElements,
} from '../testHelpers';

/**
 * Quantitative fidelity report for a round-trip export->parse cycle.
 */
interface FidelityReport {
  /** Whether the note count matches exactly */
  noteCountMatch: boolean;
  /** Fraction of pitches preserved exactly (0-1) */
  pitchAccuracy: number;
  /** Fraction of durations within 10% tolerance (0-1) */
  durationAccuracy: number;
  /** Whether tempo is within 1 BPM */
  tempoPreserved: boolean;
  /** Whether key signature is preserved */
  keySignaturePreserved: boolean;
  /** Whether time signature is preserved */
  timeSigPreserved: boolean;
  /** Weighted composite score: 0.4*pitch + 0.3*duration + 0.1*tempo + 0.1*key + 0.1*timeSig */
  overallScore: number;
}

/**
 * Measure the round-trip fidelity of a composition through MIDI export and re-parse.
 *
 * Exports the composition to MIDI, parses it back with parseMidiFile, and
 * compares note data quantitatively.
 */
function measureRoundtripFidelity(composition: Composition): FidelityReport {
  // 1. Export composition to MIDI buffer
  const midiBuffer = compositionToMidi(composition);

  // 2. Parse buffer with parseMidiFile
  const parsed: ParsedMIDI = parseMidiFile(Buffer.from(midiBuffer));

  // 3. Extract expected notes from composition
  const expectedNotes: Array<{ midi: number; durationBeats: number }> = [];
  for (const track of composition.tracks) {
    const voiceSources = track.staves && track.staves.length > 0
      ? track.staves.flatMap(stave => stave.voices)
      : track.parts?.flatMap(part => part.voices) ?? [];

    for (const voice of voiceSources) {
      for (const measure of voice.measures) {
        for (const element of measure.elements) {
          if (element.type === 'note') {
            const note = element as { type: 'note'; pitch: { step: string; octave: number; alter?: number }; duration: { numerator: number; denominator: number } };
            const midi = pitchToMidi(note.pitch as any);
            const durationBeats = (note.duration.numerator / note.duration.denominator) * 4;
            expectedNotes.push({ midi, durationBeats });
          } else if (element.type === 'chord') {
            const chord = element as { type: 'chord'; notes: Array<{ pitch: { step: string; octave: number; alter?: number } }>; duration: { numerator: number; denominator: number } };
            const durationBeats = (chord.duration.numerator / chord.duration.denominator) * 4;
            for (const cn of chord.notes) {
              const midi = pitchToMidi(cn.pitch as any);
              expectedNotes.push({ midi, durationBeats });
            }
          }
        }
      }
    }
  }

  // 4. Compare note counts
  const noteCountMatch = parsed.notes.length === expectedNotes.length;

  // 5. Compare pitches - sort both by pitch for comparison
  const expectedMidis = expectedNotes.map(n => n.midi).sort((a, b) => a - b);
  const parsedMidis = parsed.notes.map(n => n.midi).sort((a, b) => a - b);

  let pitchMatches = 0;
  const compareCount = Math.min(expectedMidis.length, parsedMidis.length);
  for (let i = 0; i < compareCount; i++) {
    if (expectedMidis[i] === parsedMidis[i]) {
      pitchMatches++;
    }
  }
  const pitchAccuracy = expectedNotes.length > 0 ? pitchMatches / expectedNotes.length : 1;

  // 6. Compare durations - sort notes by onset time for ordered comparison
  const sortedParsed = [...parsed.notes].sort((a, b) => a.ticks - b.ticks);
  const ppq = parsed.ppq;

  let durationMatches = 0;
  const expectedDurations = expectedNotes.map(n => n.durationBeats * ppq); // Expected duration in ticks
  // Sort parsed notes by onset to align with expected note order
  const parsedDurations = sortedParsed.map(n => n.durationTicks);

  const durationCompareCount = Math.min(expectedDurations.length, parsedDurations.length);
  for (let i = 0; i < durationCompareCount; i++) {
    const expected = expectedDurations[i];
    const actual = parsedDurations[i];
    // Within 10% tolerance
    if (expected > 0 && Math.abs(actual - expected) / expected <= 0.1) {
      durationMatches++;
    }
  }
  const durationAccuracy = expectedNotes.length > 0 ? durationMatches / expectedNotes.length : 1;

  // 7. Compare tempo
  const expectedTempo = composition.tempo ?? 120;
  const parsedTempo = parsed.tempos.length > 0 ? parsed.tempos[0].bpm : 120;
  const tempoPreserved = Math.abs(parsedTempo - expectedTempo) <= 1;

  // 8. Compare key signature
  // @tonejs/midi limitation: key signature is often not preserved (key is undefined).
  // We score this honestly — if the key is missing, keySignaturePreserved = false.
  let keySignaturePreserved = false;
  if (parsed.keySignature && parsed.keySignature.key) {
    keySignaturePreserved = parsed.keySignature.sharpsFlats === composition.keySignature.fifths;
  }

  // 9. Compare time signature
  let timeSigPreserved = false;
  if (parsed.timeSignatures.length > 0) {
    timeSigPreserved =
      parsed.timeSignatures[0].numerator === composition.timeSignature.numerator &&
      parsed.timeSignatures[0].denominator === composition.timeSignature.denominator;
  }

  // 10. Calculate overall score
  const overallScore =
    0.4 * pitchAccuracy +
    0.3 * durationAccuracy +
    0.1 * (tempoPreserved ? 1 : 0) +
    0.1 * (keySignaturePreserved ? 1 : 0) +
    0.1 * (timeSigPreserved ? 1 : 0);

  return {
    noteCountMatch,
    pitchAccuracy,
    durationAccuracy,
    tempoPreserved,
    keySignaturePreserved,
    timeSigPreserved,
    overallScore,
  };
}

describe('Round-trip Fidelity', () => {
  describe('Single voice fidelity', () => {
    it('simple melody preserves pitch perfectly', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'F', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const report = measureRoundtripFidelity(composition);
      console.log('Simple melody fidelity:', JSON.stringify(report, null, 2));

      expect(report.pitchAccuracy).toBe(1.0);
      expect(report.noteCountMatch).toBe(true);
    });

    it('simple melody preserves duration', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'F', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const report = measureRoundtripFidelity(composition);
      expect(report.durationAccuracy).toBeGreaterThanOrEqual(0.9);
    });

    it('overall score >= 0.9 for simple melody', () => {
      const composition = compositionWithElements([
        createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
        createNote({ step: 'F', octave: 4 }, { numerator: 1, denominator: 4 }),
      ]);

      const report = measureRoundtripFidelity(composition);
      // With keySig honestly scored as false, max = 0.4+0.3+0.1+0+0.1 = 0.9
      // Floating point: 0.8999... so use 0.89 threshold
      expect(report.overallScore).toBeGreaterThanOrEqual(0.89);
    });
  });

  describe('Chord fidelity', () => {
    it('chord notes preserved', () => {
      const composition = compositionWithElements([
        createChord(
          [
            { step: 'C', octave: 4 },
            { step: 'E', octave: 4 },
            { step: 'G', octave: 4 },
          ],
          { numerator: 1, denominator: 4 }
        ),
      ]);

      const report = measureRoundtripFidelity(composition);
      console.log('Chord fidelity:', JSON.stringify(report, null, 2));

      expect(report.noteCountMatch).toBe(true);
      expect(report.pitchAccuracy).toBe(1.0);
    });
  });

  describe('Complex composition fidelity', () => {
    it('multi-measure composition', () => {
      // 4 measures of mixed durations: half, quarter, eighth notes
      const composition = createComposition({
        tracks: [
          {
            id: 'track-1',
            name: 'Piano',
            parts: [
              {
                id: 'part-1',
                voices: [
                  {
                    id: 'voice-1',
                    measures: [
                      {
                        id: 'm1',
                        number: 1,
                        elements: [
                          createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 2 }),
                          createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 4 }),
                          createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 4 }),
                        ],
                      },
                      {
                        id: 'm2',
                        number: 2,
                        elements: [
                          createNote({ step: 'A', octave: 4 }, { numerator: 1, denominator: 4 }),
                          createNote({ step: 'B', octave: 4 }, { numerator: 1, denominator: 4 }),
                          createNote({ step: 'C', octave: 5 }, { numerator: 1, denominator: 2 }),
                        ],
                      },
                      {
                        id: 'm3',
                        number: 3,
                        elements: [
                          createNote({ step: 'D', octave: 5 }, { numerator: 1, denominator: 8 }),
                          createNote({ step: 'E', octave: 5 }, { numerator: 1, denominator: 8 }),
                          createNote({ step: 'F', octave: 5 }, { numerator: 1, denominator: 8 }),
                          createNote({ step: 'G', octave: 5 }, { numerator: 1, denominator: 8 }),
                          createNote({ step: 'A', octave: 5 }, { numerator: 1, denominator: 2 }),
                        ],
                      },
                      {
                        id: 'm4',
                        number: 4,
                        elements: [
                          createNote({ step: 'G', octave: 5 }, { numerator: 1, denominator: 4 }),
                          createNote({ step: 'F', octave: 5 }, { numerator: 1, denominator: 4 }),
                          createNote({ step: 'E', octave: 5 }, { numerator: 1, denominator: 4 }),
                          createNote({ step: 'D', octave: 5 }, { numerator: 1, denominator: 4 }),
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

      const report = measureRoundtripFidelity(composition);
      console.log('Multi-measure fidelity:', JSON.stringify(report, null, 2));

      expect(report.overallScore).toBeGreaterThanOrEqual(0.8);
    });

    it('composition with tempo and key signature', () => {
      const composition = compositionWithElements(
        [
          createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 4 }),
          createNote({ step: 'A', octave: 4 }, { numerator: 1, denominator: 4 }),
          createNote({ step: 'B', octave: 4 }, { numerator: 1, denominator: 4 }),
          createNote({ step: 'D', octave: 5 }, { numerator: 1, denominator: 4 }),
        ],
        {
          tempo: 90,
          keySignature: { fifths: 1, mode: 'major' }, // G major
        }
      );

      const report = measureRoundtripFidelity(composition);
      console.log('Tempo+key fidelity:', JSON.stringify(report, null, 2));

      expect(report.tempoPreserved).toBe(true);
      // Key signature is NOT preserved due to @tonejs/midi limitation (scored honestly)
      // Max score with keySig=0: 0.4*pitch + 0.3*dur + 0.1*tempo + 0 + 0.1*timeSig = 0.9
      expect(report.overallScore).toBeGreaterThanOrEqual(0.7);
    });
  });

  describe('Key signature round-trip limitation', () => {
    it('documents that @tonejs/midi drops key signature (flip to true when fixed)', () => {
      const composition = compositionWithElements(
        [
          createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 4 }),
          createNote({ step: 'A', octave: 4 }, { numerator: 1, denominator: 4 }),
        ],
        {
          keySignature: { fifths: 1, mode: 'major' }, // G major
        }
      );

      const report = measureRoundtripFidelity(composition);

      // @tonejs/midi does not preserve key signatures — this test documents
      // the known limitation. When the library is fixed, flip this assertion
      // to expect(report.keySignaturePreserved).toBe(true)
      expect(report.keySignaturePreserved).toBe(false);
    });
  });

  describe('Score tracking', () => {
    it('fidelity scores are between 0 and 1', () => {
      const compositions = [
        // Simple melody
        compositionWithElements([
          createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 }),
          createNote({ step: 'D', octave: 4 }, { numerator: 1, denominator: 4 }),
        ]),
        // Chord
        compositionWithElements([
          createChord(
            [{ step: 'C', octave: 4 }, { step: 'E', octave: 4 }, { step: 'G', octave: 4 }],
            { numerator: 1, denominator: 2 }
          ),
        ]),
        // Mixed durations
        compositionWithElements([
          createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 2 }),
          createNote({ step: 'E', octave: 4 }, { numerator: 1, denominator: 8 }),
          createNote({ step: 'G', octave: 4 }, { numerator: 1, denominator: 8 }),
        ]),
      ];

      for (const composition of compositions) {
        const report = measureRoundtripFidelity(composition);
        console.log('Fidelity report:', JSON.stringify(report, null, 2));

        expect(report.pitchAccuracy).toBeGreaterThanOrEqual(0);
        expect(report.pitchAccuracy).toBeLessThanOrEqual(1);
        expect(report.durationAccuracy).toBeGreaterThanOrEqual(0);
        expect(report.durationAccuracy).toBeLessThanOrEqual(1);
        expect(report.overallScore).toBeGreaterThanOrEqual(0);
        expect(report.overallScore).toBeLessThanOrEqual(1);
      }
    });
  });
});
