/**
 * Complex MIDI Transcription Tests
 *
 * Regression tests for complex real-world MIDI scenarios:
 * - Multi-track handling (4+ tracks without crash)
 * - Notes extracted from all tracks
 * - Key signature detection
 * - Time signature changes mid-piece
 * - Dense notes performance (< 5 seconds)
 *
 * Uses programmatically generated fixtures for controlled, reliable tests.
 */

import { transcribeMidi, summarizeTranscription } from '../transcriber';
import { toComposition } from '../toComposition';
import {
  generateMultiTrackMidi,
  generateKeyChangeMidi,
  generateTimeSignatureChangeMidi,
  generateDenseNotesMidi,
  generateFullOrchestralMidi,
} from './fixtures/generators';

describe('Complex MIDI Transcription', () => {
  describe('Multi-track handling', () => {
    it('handles 4-track orchestral MIDI without crashing', () => {
      const buffer = generateMultiTrackMidi();
      expect(() => transcribeMidi(buffer)).not.toThrow();
    });

    it('extracts notes from all 4 tracks', () => {
      const buffer = generateMultiTrackMidi();
      const result = transcribeMidi(buffer);

      // Multi-track MIDI should have notes from all tracks
      expect(result.parsed.notes.length).toBeGreaterThan(0);
      expect(result.parsed.trackCount).toBe(4);

      // Check that notes come from different tracks
      const trackIndices = new Set(result.parsed.notes.map(n => n.trackIndex));
      expect(trackIndices.size).toBe(4);
    });

    it('preserves track names', () => {
      const buffer = generateMultiTrackMidi();
      const result = transcribeMidi(buffer);

      expect(result.parsed.trackNames).toContain('Violin');
      expect(result.parsed.trackNames).toContain('Viola');
      expect(result.parsed.trackNames).toContain('Cello');
      expect(result.parsed.trackNames).toContain('Piano');
    });

    it('converts multi-track to composition with multiple tracks', () => {
      const buffer = generateMultiTrackMidi();
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      // Each MIDI track becomes an app track
      expect(composition.tracks.length).toBe(4);
    });
  });

  describe('Key signature detection', () => {
    it('detects key change content without crashing', () => {
      const buffer = generateKeyChangeMidi();
      expect(() => transcribeMidi(buffer)).not.toThrow();
    });

    it('extracts notes from both key sections', () => {
      const buffer = generateKeyChangeMidi();
      const result = transcribeMidi(buffer);

      // C major + G major sections = 16 notes total
      expect(result.parsed.notes.length).toBe(16);
    });

    it('infers key from pitch content', () => {
      const buffer = generateKeyChangeMidi();
      const result = transcribeMidi(buffer);

      // Key detection should work (method should be pitch-histogram since no meta event)
      expect(result.inferredKey.method).toBe('pitch-histogram');
      expect(result.inferredKey.confidence).toBeGreaterThan(0.5);
    });

    it('converts key change MIDI to composition', () => {
      const buffer = generateKeyChangeMidi();
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      // Should have a track with measures
      expect(composition.tracks.length).toBeGreaterThanOrEqual(1);
      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();
      expect(measures!.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Time signature changes', () => {
    it('handles time signature change without crashing', () => {
      const buffer = generateTimeSignatureChangeMidi();
      expect(() => transcribeMidi(buffer)).not.toThrow();
    });

    it('detects multiple time signatures', () => {
      const buffer = generateTimeSignatureChangeMidi();
      const result = transcribeMidi(buffer);

      // Should have 2 time signatures (4/4 and 3/4)
      expect(result.parsed.timeSignatures.length).toBe(2);
      expect(result.parsed.timeSignatures[0]).toEqual({
        numerator: 4,
        denominator: 4,
        ticks: 0,
      });
      expect(result.parsed.timeSignatures[1]).toEqual({
        numerator: 3,
        denominator: 4,
        ticks: 3840, // After 2 measures of 4/4
      });
    });

    it('converts time signature change MIDI to composition', () => {
      const buffer = generateTimeSignatureChangeMidi();
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      // Should preserve time signature change events
      expect(composition.timeSignatureEvents).toBeDefined();
      expect(composition.timeSignatureEvents!.length).toBe(1); // One change event (initial is base)
    });

    it('extracts notes from both time signature sections', () => {
      const buffer = generateTimeSignatureChangeMidi();
      const result = transcribeMidi(buffer);

      // 8 notes in 4/4 section + 6 notes in 3/4 section = 14 notes
      expect(result.parsed.notes.length).toBe(14);
    });
  });

  describe('Dense notes performance', () => {
    it('handles 64 16th notes without crashing', () => {
      const buffer = generateDenseNotesMidi();
      expect(() => transcribeMidi(buffer)).not.toThrow();
    });

    it('completes transcription in under 5 seconds', () => {
      const buffer = generateDenseNotesMidi();

      const startTime = performance.now();
      transcribeMidi(buffer);
      const endTime = performance.now();

      const durationMs = endTime - startTime;
      expect(durationMs).toBeLessThan(5000);
    });

    it('extracts all 64 notes', () => {
      const buffer = generateDenseNotesMidi();
      const result = transcribeMidi(buffer);

      // 4 measures of 16th notes = 64 notes
      expect(result.parsed.notes.length).toBe(64);
    });

    it('converts dense notes to composition', () => {
      const buffer = generateDenseNotesMidi();
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      // Should have a track with measures
      expect(composition.tracks.length).toBeGreaterThanOrEqual(1);
      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();
      expect(measures!.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Full orchestral complexity', () => {
    it('handles 5-track orchestral with time sig change without crashing', () => {
      const buffer = generateFullOrchestralMidi();
      expect(() => transcribeMidi(buffer)).not.toThrow();
    });

    it('extracts notes from all 5 tracks', () => {
      const buffer = generateFullOrchestralMidi();
      const result = transcribeMidi(buffer);

      // Should have notes from all tracks
      const trackIndices = new Set(result.parsed.notes.map(n => n.trackIndex));
      expect(trackIndices.size).toBe(5);
    });

    it('detects dynamics from wide velocity range', () => {
      const buffer = generateFullOrchestralMidi();
      const result = transcribeMidi(buffer);

      // Should detect dynamics from pp (0.3) to ff (0.95) range
      expect(result.dynamics.length).toBeGreaterThan(0);
    });

    it('detects 6/8 time signature change', () => {
      const buffer = generateFullOrchestralMidi();
      const result = transcribeMidi(buffer);

      // Should have 2 time signatures (4/4 and 6/8)
      expect(result.parsed.timeSignatures.length).toBe(2);
      expect(result.parsed.timeSignatures[1]).toEqual({
        numerator: 6,
        denominator: 8,
        ticks: 3840,
      });
    });

    it('converts full orchestral to composition with 5 tracks', () => {
      const buffer = generateFullOrchestralMidi();
      const result = transcribeMidi(buffer);
      const composition = toComposition(result);

      expect(composition.tracks.length).toBe(5);
    });

    it('summarizes complex transcription without error', () => {
      const buffer = generateFullOrchestralMidi();
      const result = transcribeMidi(buffer);
      const summary = summarizeTranscription(result);

      expect(summary).toContain('Tempo:');
      expect(summary).toContain('Time Signature:');
      expect(summary).toContain('Notes:');
    });
  });

  describe('Error resilience', () => {
    it('handles empty MIDI gracefully', () => {
      // Create minimal valid MIDI
      const { Midi } = require('@tonejs/midi');
      const midi = new Midi();
      const buffer = midi.toArray().buffer;

      expect(() => transcribeMidi(buffer)).not.toThrow();

      const result = transcribeMidi(buffer);
      expect(result.parsed.notes.length).toBe(0);
    });

    it('handles single note MIDI', () => {
      const { Midi } = require('@tonejs/midi');
      const midi = new Midi();
      const track = midi.addTrack();
      track.addNote({ midi: 60, time: 0, duration: 0.5 });
      const buffer = midi.toArray().buffer;

      const result = transcribeMidi(buffer);
      expect(result.parsed.notes.length).toBe(1);

      const composition = toComposition(result);
      expect(composition.tracks.length).toBeGreaterThanOrEqual(1);
    });

    it('handles very long MIDI (20+ measures)', () => {
      const { Midi } = require('@tonejs/midi');
      const midi = new Midi();
      midi.header.setTempo(120);
      const track = midi.addTrack();

      // Add notes for 20 measures (80 beats at 4/4)
      for (let i = 0; i < 80; i++) {
        track.addNote({
          midi: 60 + (i % 12),
          time: i * 0.5, // Half note spacing
          duration: 0.45,
          velocity: 0.7,
        });
      }
      const buffer = midi.toArray().buffer;

      expect(() => transcribeMidi(buffer)).not.toThrow();

      const result = transcribeMidi(buffer);
      expect(result.parsed.notes.length).toBe(80);

      const composition = toComposition(result);
      const measures = composition.tracks[0].staves?.[0].voices[0].measures;
      expect(measures).toBeDefined();
      expect(measures!.length).toBeGreaterThanOrEqual(10);
    });
  });
});
