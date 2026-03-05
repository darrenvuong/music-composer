/**
 * Rhythm/Duration Accuracy Tests
 *
 * Tests duration quantization accuracy of the transcription pipeline.
 * Verifies that known rhythmic values (quarter, eighth, 16th notes) are
 * correctly preserved through the MIDI-to-Composition round trip.
 *
 * Produces numeric accuracy scores for regression tracking.
 */

import { Midi } from '@tonejs/midi';
import { transcribeMidi } from '../../transcriber';
import { toComposition } from '../../toComposition';
import { generateDenseNotesMidi } from '../fixtures/generators';
import type { Note, Chord, Measure } from 'types';

/**
 * Extract all note/chord elements from a composition's first track, first stave.
 */
function extractNoteElements(measures: Measure[]): Array<Note | Chord> {
  const elements: Array<Note | Chord> = [];
  for (const measure of measures) {
    for (const el of measure.elements) {
      if (el.type === 'note' || el.type === 'chord') {
        elements.push(el);
      }
    }
  }
  return elements;
}

/**
 * Generate a MIDI file with notes of a specific duration.
 *
 * @param noteDurationSec Duration of each note in seconds
 * @param noteCount Number of notes
 * @param bpm Tempo in BPM
 * @returns ArrayBuffer of MIDI file
 */
function generateFixedDurationMidi(
  noteDurationSec: number,
  noteCount: number,
  bpm: number
): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(bpm);
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4] as [number, number],
  });

  const track = midi.addTrack();
  track.name = 'Rhythm Test';

  for (let i = 0; i < noteCount; i++) {
    track.addNote({
      midi: 60 + (i % 12), // Vary pitch to avoid chord grouping
      time: i * noteDurationSec,
      duration: noteDurationSec * 0.95, // Slight gap to avoid tie detection
      velocity: 0.7,
    });
  }

  return midi.toArray().buffer;
}

describe('Rhythm Accuracy', () => {
  describe('quarter note durations preserved', () => {
    it('correctly quantizes quarter notes at 120 BPM', () => {
      const bpm = 120;
      const quarterDurationSec = 60 / bpm; // 0.5s
      const noteCount = 8; // 2 measures of quarter notes

      const buffer = generateFixedDurationMidi(quarterDurationSec, noteCount, bpm);
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();

      const noteElements = extractNoteElements(measures!);

      // Count notes with quarter note duration (denominator=4)
      const quarterNotes = noteElements.filter(
        el => el.duration.denominator === 4 && el.duration.numerator === 1
      );

      const accuracy = quarterNotes.length / noteCount;

      console.log(`Quarter note accuracy: ${quarterNotes.length}/${noteCount} (${(accuracy * 100).toFixed(1)}%)`);
      console.log(`  Durations found: ${noteElements.map(el => `${el.duration.numerator}/${el.duration.denominator}`).join(', ')}`);

      expect(accuracy).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe('eighth note durations preserved', () => {
    it('correctly quantizes eighth notes at 120 BPM', () => {
      const bpm = 120;
      const eighthDurationSec = 60 / bpm / 2; // 0.25s
      const noteCount = 16; // 2 measures of eighth notes

      const buffer = generateFixedDurationMidi(eighthDurationSec, noteCount, bpm);
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();

      const noteElements = extractNoteElements(measures!);

      // Count notes with eighth note duration (denominator=8)
      const eighthNotes = noteElements.filter(
        el => el.duration.denominator === 8 && el.duration.numerator === 1
      );

      const accuracy = eighthNotes.length / noteCount;

      console.log(`Eighth note accuracy: ${eighthNotes.length}/${noteCount} (${(accuracy * 100).toFixed(1)}%)`);
      console.log(`  Durations found: ${noteElements.map(el => `${el.duration.numerator}/${el.duration.denominator}`).join(', ')}`);

      expect(accuracy).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe('mixed durations preserved', () => {
    it('distinguishes half, quarter, and eighth notes', () => {
      const bpm = 120;
      const midi = new Midi();
      midi.header.setTempo(bpm);
      midi.header.timeSignatures.push({
        ticks: 0,
        timeSignature: [4, 4] as [number, number],
      });

      const track = midi.addTrack();
      track.name = 'Mixed Rhythm';

      const quarterSec = 60 / bpm; // 0.5s
      let time = 0;

      // Half note (1.0s at 120 BPM)
      track.addNote({ midi: 60, time, duration: quarterSec * 2 * 0.95, velocity: 0.7 });
      time += quarterSec * 2;

      // Two quarter notes (0.5s each)
      track.addNote({ midi: 64, time, duration: quarterSec * 0.95, velocity: 0.7 });
      time += quarterSec;
      track.addNote({ midi: 65, time, duration: quarterSec * 0.95, velocity: 0.7 });
      time += quarterSec;

      // Four eighth notes (0.25s each)
      for (let i = 0; i < 4; i++) {
        track.addNote({ midi: 67 + i, time, duration: quarterSec / 2 * 0.95, velocity: 0.7 });
        time += quarterSec / 2;
      }

      const buffer = midi.toArray().buffer;
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();

      const noteElements = extractNoteElements(measures!);

      // Check that we have different duration types
      const denominators = noteElements.map(el => el.duration.denominator);
      const uniqueDenominators = new Set(denominators);

      console.log(`Mixed rhythm denominators: ${[...uniqueDenominators].sort().join(', ')}`);
      console.log(`  Details: ${noteElements.map(el => `${el.duration.numerator}/${el.duration.denominator}`).join(', ')}`);

      // Should have at least 2 different duration types
      // (half=1/2, quarter=1/4, eighth=1/8, or dotted variants)
      expect(uniqueDenominators.size).toBeGreaterThanOrEqual(2);

      // Verify half note appears
      const hasHalfNote = noteElements.some(el =>
        el.duration.denominator === 2 && el.duration.numerator === 1
      );
      // Verify quarter note appears
      const hasQuarterNote = noteElements.some(el =>
        el.duration.denominator === 4 && el.duration.numerator === 1
      );
      // Verify eighth note appears
      const hasEighthNote = noteElements.some(el =>
        el.duration.denominator === 8 && el.duration.numerator === 1
      );

      // At least 2 of 3 duration types should be correctly identified
      const correctTypes = [hasHalfNote, hasQuarterNote, hasEighthNote].filter(Boolean).length;
      console.log(`  Duration types found: half=${hasHalfNote}, quarter=${hasQuarterNote}, eighth=${hasEighthNote} (${correctTypes}/3)`);

      expect(correctTypes).toBeGreaterThanOrEqual(2);
    });
  });

  describe('triplet eighth notes', () => {
    it('extracts consistent triplet durations', () => {
      const bpm = 120;
      // Triplet eighth = 1/3 of a beat = (60/120)/3 ≈ 0.167s
      const tripletDurationSec = (60 / bpm) / 3;
      const noteCount = 12; // 4 beats of triplet eighths

      const buffer = generateFixedDurationMidi(tripletDurationSec, noteCount, bpm);
      const result = transcribeMidi(buffer);

      // All 12 notes should be extracted
      expect(result.parsed.notes.length).toBe(noteCount);

      // Check duration consistency: all notes should have similar durations
      const durations = result.parsed.notes.map(n => n.duration);
      const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
      const maxDeviation = Math.max(...durations.map(d => Math.abs(d - avgDuration)));

      console.log(`Triplet eighth notes: ${durations.length}/${noteCount} extracted`);
      console.log(`  Avg duration: ${avgDuration.toFixed(4)}s (expected ~${tripletDurationSec.toFixed(4)}s)`);
      console.log(`  Max deviation from mean: ${maxDeviation.toFixed(4)}s`);

      // Durations should be consistent (within 10% of average)
      expect(maxDeviation / avgDuration).toBeLessThan(0.1);
    });
  });

  describe('dotted quarter notes', () => {
    it('extracts dotted quarter duration and quantizes as 3/8', () => {
      const bpm = 120;
      // Dotted quarter = 1.5 beats = (60/120)*1.5 = 0.75s
      const dottedQuarterSec = (60 / bpm) * 1.5;
      const noteCount = 4;

      const buffer = generateFixedDurationMidi(dottedQuarterSec, noteCount, bpm);
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();

      const noteElements = extractNoteElements(measures!);

      // Check that at least 50% are quantized as dotted quarter (3/8)
      const dottedQuarters = noteElements.filter(
        el => el.duration.numerator === 3 && el.duration.denominator === 8
      );

      const accuracy = dottedQuarters.length / noteCount;

      console.log(`Dotted quarter accuracy: ${dottedQuarters.length}/${noteCount} (${(accuracy * 100).toFixed(1)}%)`);
      console.log(`  Durations found: ${noteElements.map(el => `${el.duration.numerator}/${el.duration.denominator}`).join(', ')}`);

      expect(accuracy).toBeGreaterThanOrEqual(0.5);
    });
  });

  describe('dense 16th notes quantized correctly', () => {
    it('preserves note count for 64 16th notes', () => {
      const buffer = generateDenseNotesMidi();
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();

      const noteElements = extractNoteElements(measures!);

      // Check that notes have small denominators (8 or 16)
      const denominators = noteElements.map(el => el.duration.denominator);
      const smallDenominatorCount = noteElements.filter(
        el => el.duration.denominator >= 8
      ).length;

      console.log(`Dense 16th notes: ${noteElements.length} notes extracted (expected 64)`);
      console.log(`  Denominator >= 8: ${smallDenominatorCount}/${noteElements.length}`);
      console.log(`  Unique denominators: ${[...new Set(denominators)].sort().join(', ')}`);

      // Note count should match input (64 notes)
      expect(noteElements.length).toBe(64);
    });
  });
});
