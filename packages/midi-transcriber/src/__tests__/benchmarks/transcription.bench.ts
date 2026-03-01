/**
 * Transcription Performance Benchmarks
 *
 * Measures throughput of the MIDI transcription pipeline across
 * different complexity levels: dense passages, orchestral scores,
 * multi-track, key changes, and full pipeline (transcribe + toComposition).
 */
import { bench, describe } from 'vitest';
import { transcribeMidi } from '../../transcriber';
import { toComposition } from '../../toComposition';
import {
  generateDenseNotesMidi,
  generateFullOrchestralMidi,
  generateMultiTrackMidi,
  generateKeyChangeMidi,
} from '../fixtures/generators';

describe('Transcription Performance', () => {
  const denseMidi = generateDenseNotesMidi();
  const orchestralMidi = generateFullOrchestralMidi();
  const multiTrackMidi = generateMultiTrackMidi();
  const keyChangeMidi = generateKeyChangeMidi();

  bench('64 16th notes (dense passage)', () => {
    transcribeMidi(denseMidi);
  });

  bench('5-track orchestral', () => {
    transcribeMidi(orchestralMidi);
  });

  bench('4-track multi-instrument', () => {
    transcribeMidi(multiTrackMidi);
  });

  bench('key change modulation', () => {
    transcribeMidi(keyChangeMidi);
  });

  bench('full pipeline: transcribe + toComposition (orchestral)', () => {
    const result = transcribeMidi(orchestralMidi);
    toComposition(result);
  });
});
