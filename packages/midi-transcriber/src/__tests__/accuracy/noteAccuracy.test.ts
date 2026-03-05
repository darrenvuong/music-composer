/**
 * Note Accuracy Tests
 *
 * Tests the full transcription pipeline accuracy using programmatic MIDI fixtures.
 * Evaluates note pitch and onset accuracy using precision/recall/F-measure metrics
 * adapted from mir_eval methodology.
 *
 * Produces numeric accuracy scores (0-1) for regression tracking.
 */

import { evaluateNoteAccuracy, type NoteEvent } from '../../accuracy';
import { transcribeMidi } from '../../transcriber';
import {
  generateKeyChangeMidi,
  generateMultiTrackMidi,
  generateDenseNotesMidi,
} from '../fixtures/generators';

/**
 * Convert parsed MIDI notes to NoteEvent array for accuracy evaluation.
 * Maps from ParsedMIDI note format (midi, time, duration) to NoteEvent (midi, onsetSec, offsetSec).
 */
function parsedNotesToNoteEvents(
  notes: Array<{ midi: number; time: number; duration: number }>
): NoteEvent[] {
  return notes.map(n => ({
    midi: n.midi,
    onsetSec: n.time,
    offsetSec: n.time + n.duration,
  }));
}

describe('Note Accuracy', () => {
  describe('evaluateNoteAccuracy edge cases', () => {
    it('perfect match returns F-measure 1.0', () => {
      const notes: NoteEvent[] = [
        { midi: 60, onsetSec: 0, offsetSec: 0.5 },
        { midi: 62, onsetSec: 0.5, offsetSec: 1.0 },
        { midi: 64, onsetSec: 1.0, offsetSec: 1.5 },
        { midi: 65, onsetSec: 1.5, offsetSec: 2.0 },
      ];

      const result = evaluateNoteAccuracy(notes, notes);

      expect(result.fMeasure).toBe(1.0);
      expect(result.precision).toBe(1.0);
      expect(result.recall).toBe(1.0);
      expect(result.matched).toBe(4);
      expect(result.falsePositives).toBe(0);
      expect(result.falseNegatives).toBe(0);
    });

    it('no overlap returns F-measure 0', () => {
      const reference: NoteEvent[] = [
        { midi: 60, onsetSec: 0, offsetSec: 0.5 },
        { midi: 62, onsetSec: 0.5, offsetSec: 1.0 },
      ];
      const estimated: NoteEvent[] = [
        { midi: 72, onsetSec: 5, offsetSec: 5.5 },
        { midi: 74, onsetSec: 5.5, offsetSec: 6.0 },
      ];

      const result = evaluateNoteAccuracy(reference, estimated);

      expect(result.fMeasure).toBe(0);
      expect(result.precision).toBe(0);
      expect(result.recall).toBe(0);
      expect(result.matched).toBe(0);
      expect(result.falsePositives).toBe(2);
      expect(result.falseNegatives).toBe(2);
    });

    it('empty reference + empty estimated = perfect score', () => {
      const result = evaluateNoteAccuracy([], []);

      expect(result.fMeasure).toBe(1.0);
      expect(result.precision).toBe(1.0);
      expect(result.recall).toBe(1.0);
    });

    it('empty reference + non-empty estimated = precision 0', () => {
      const estimated: NoteEvent[] = [
        { midi: 60, onsetSec: 0, offsetSec: 0.5 },
      ];

      const result = evaluateNoteAccuracy([], estimated);

      expect(result.precision).toBe(0);
      expect(result.falsePositives).toBe(1);
    });

    it('non-empty reference + empty estimated = recall 0', () => {
      const reference: NoteEvent[] = [
        { midi: 60, onsetSec: 0, offsetSec: 0.5 },
      ];

      const result = evaluateNoteAccuracy(reference, []);

      expect(result.recall).toBe(0);
      expect(result.falseNegatives).toBe(1);
    });
  });

  describe('single track melody accuracy', () => {
    it('transcribes C major scale with high accuracy', () => {
      // Generate C major scale MIDI (first 8 notes of key change midi)
      const buffer = generateKeyChangeMidi();
      const result = transcribeMidi(buffer);

      // Build reference NoteEvents from the known C major section (first 8 notes)
      const cMajorReference: NoteEvent[] = [
        { midi: 60, onsetSec: 0, offsetSec: 0.5 },      // C4
        { midi: 62, onsetSec: 0.5, offsetSec: 1.0 },    // D4
        { midi: 64, onsetSec: 1.0, offsetSec: 1.5 },    // E4
        { midi: 65, onsetSec: 1.5, offsetSec: 2.0 },    // F4
        { midi: 67, onsetSec: 2.0, offsetSec: 2.5 },    // G4
        { midi: 69, onsetSec: 2.5, offsetSec: 3.0 },    // A4
        { midi: 71, onsetSec: 3.0, offsetSec: 3.5 },    // B4
        { midi: 72, onsetSec: 3.5, offsetSec: 4.0 },    // C5
      ];

      // Convert transcribed notes to NoteEvents (use all 16 notes from the full MIDI)
      const allReference: NoteEvent[] = [
        ...cMajorReference,
        // G major section (notes 9-16)
        { midi: 67, onsetSec: 4.0, offsetSec: 4.5 },    // G4
        { midi: 69, onsetSec: 4.5, offsetSec: 5.0 },    // A4
        { midi: 71, onsetSec: 5.0, offsetSec: 5.5 },    // B4
        { midi: 72, onsetSec: 5.5, offsetSec: 6.0 },    // C5
        { midi: 74, onsetSec: 6.0, offsetSec: 6.5 },    // D5
        { midi: 76, onsetSec: 6.5, offsetSec: 7.0 },    // E5
        { midi: 78, onsetSec: 7.0, offsetSec: 7.5 },    // F#5
        { midi: 79, onsetSec: 7.5, offsetSec: 8.0 },    // G5
      ];

      // Convert parsed notes to NoteEvents for comparison
      // Note: timing uses seconds from @tonejs/midi which may differ slightly from
      // our reference due to tempo mapping, so we use generous tolerance
      const estimated = parsedNotesToNoteEvents(result.parsed.notes);

      const accuracy = evaluateNoteAccuracy(allReference, estimated, {
        onsetToleranceSec: 0.05,   // 50ms mir_eval standard (programmatic MIDI — no lossy conversion)
        offsetToleranceSec: 0.1,   // 100ms offset tolerance
      });

      // Log score for tracking
      console.log(`C major scale accuracy: F=${accuracy.fMeasure.toFixed(3)}, P=${accuracy.precision.toFixed(3)}, R=${accuracy.recall.toFixed(3)}`);

      expect(accuracy.fMeasure).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe('multi-track note extraction accuracy', () => {
    it('captures notes from all 4 tracks with high recall', () => {
      const buffer = generateMultiTrackMidi();
      const result = transcribeMidi(buffer);

      // Build reference NoteEvents from all tracks as defined in generators.ts
      // Violin: 7 notes
      const violinRef: NoteEvent[] = [
        { midi: 76, onsetSec: 0, offsetSec: 0.5 },
        { midi: 79, onsetSec: 0.5, offsetSec: 1.0 },
        { midi: 81, onsetSec: 1.0, offsetSec: 1.5 },
        { midi: 79, onsetSec: 1.5, offsetSec: 2.0 },
        { midi: 76, onsetSec: 2.0, offsetSec: 3.0 },
        { midi: 74, onsetSec: 3.0, offsetSec: 3.5 },
        { midi: 76, onsetSec: 3.5, offsetSec: 4.0 },
      ];
      // Viola: 7 notes
      const violaRef: NoteEvent[] = [
        { midi: 64, onsetSec: 0, offsetSec: 0.5 },
        { midi: 67, onsetSec: 0.5, offsetSec: 1.0 },
        { midi: 69, onsetSec: 1.0, offsetSec: 1.5 },
        { midi: 67, onsetSec: 1.5, offsetSec: 2.0 },
        { midi: 64, onsetSec: 2.0, offsetSec: 3.0 },
        { midi: 62, onsetSec: 3.0, offsetSec: 3.5 },
        { midi: 64, onsetSec: 3.5, offsetSec: 4.0 },
      ];
      // Cello: 4 notes
      const celloRef: NoteEvent[] = [
        { midi: 40, onsetSec: 0, offsetSec: 1.0 },
        { midi: 43, onsetSec: 1.0, offsetSec: 2.0 },
        { midi: 45, onsetSec: 2.0, offsetSec: 3.0 },
        { midi: 40, onsetSec: 3.0, offsetSec: 4.0 },
      ];
      // Piano: 15 notes (chords: 3+3+3+3+3)
      const pianoRef: NoteEvent[] = [
        { midi: 52, onsetSec: 0, offsetSec: 0.5 },
        { midi: 55, onsetSec: 0, offsetSec: 0.5 },
        { midi: 59, onsetSec: 0, offsetSec: 0.5 },
        { midi: 55, onsetSec: 0.5, offsetSec: 1.0 },
        { midi: 59, onsetSec: 0.5, offsetSec: 1.0 },
        { midi: 62, onsetSec: 0.5, offsetSec: 1.0 },
        { midi: 57, onsetSec: 1.0, offsetSec: 1.5 },
        { midi: 60, onsetSec: 1.0, offsetSec: 1.5 },
        { midi: 64, onsetSec: 1.0, offsetSec: 1.5 },
        { midi: 55, onsetSec: 1.5, offsetSec: 2.0 },
        { midi: 59, onsetSec: 1.5, offsetSec: 2.0 },
        { midi: 62, onsetSec: 1.5, offsetSec: 2.0 },
        { midi: 52, onsetSec: 2.0, offsetSec: 4.0 },
        { midi: 55, onsetSec: 2.0, offsetSec: 4.0 },
        { midi: 59, onsetSec: 2.0, offsetSec: 4.0 },
      ];

      const allReference = [...violinRef, ...violaRef, ...celloRef, ...pianoRef];
      const estimated = parsedNotesToNoteEvents(result.parsed.notes);

      const accuracy = evaluateNoteAccuracy(allReference, estimated, {
        onsetToleranceSec: 0.05,   // 50ms mir_eval standard (programmatic MIDI — no lossy conversion)
        offsetToleranceSec: 0.15,  // 150ms offset tolerance
      });

      // Log score for tracking
      console.log(`Multi-track accuracy: F=${accuracy.fMeasure.toFixed(3)}, P=${accuracy.precision.toFixed(3)}, R=${accuracy.recall.toFixed(3)}`);
      console.log(`  Matched: ${accuracy.matched}/${allReference.length}, FP=${accuracy.falsePositives}, FN=${accuracy.falseNegatives}`);

      expect(accuracy.recall).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe('dense passage accuracy', () => {
    it('captures all 64 16th notes from dense passage', () => {
      const buffer = generateDenseNotesMidi();
      const result = transcribeMidi(buffer);

      // Build reference NoteEvents for 64 16th notes at 160 BPM
      const sixteenthDuration = 60 / 160 / 4;
      const arpeggio = [60, 64, 67, 72, 67, 64];
      const reference: NoteEvent[] = [];

      for (let i = 0; i < 64; i++) {
        const pitch = arpeggio[i % arpeggio.length] + Math.floor(i / 16) * 12;
        const onset = i * sixteenthDuration;
        const offset = onset + sixteenthDuration * 0.9;
        reference.push({ midi: pitch, onsetSec: onset, offsetSec: offset });
      }

      const estimated = parsedNotesToNoteEvents(result.parsed.notes);

      const accuracy = evaluateNoteAccuracy(reference, estimated, {
        onsetToleranceSec: 0.05,
        offsetToleranceSec: 0.1,
      });

      // Log score for tracking
      console.log(`Dense passage accuracy: F=${accuracy.fMeasure.toFixed(3)}, P=${accuracy.precision.toFixed(3)}, R=${accuracy.recall.toFixed(3)}`);
      console.log(`  Notes: ${result.parsed.notes.length}/64 extracted`);

      // All 64 notes should be captured
      expect(accuracy.recall).toBe(1.0);
      expect(accuracy.fMeasure).toBeGreaterThanOrEqual(0.95);
    });
  });
});
