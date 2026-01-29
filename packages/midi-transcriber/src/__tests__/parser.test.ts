/**
 * Tests for MIDI parser
 */

import { Midi } from '@tonejs/midi';
import { parseMidiFile } from '../parser';

describe('parseMidiFile', () => {
  it('should extract PPQ from MIDI file', () => {
    // Create a simple MIDI file - PPQ is read-only, defaults to 480
    const midi = new Midi();
    const buffer = midi.toArray();

    const result = parseMidiFile(buffer);

    expect(result.ppq).toBe(480); // Default PPQ
  });

  it('should extract tempo events', () => {
    const midi = new Midi();
    midi.header.setTempo(140);
    const buffer = midi.toArray();

    const result = parseMidiFile(buffer);

    expect(result.tempos).toHaveLength(1);
    expect(result.tempos[0].bpm).toBeCloseTo(140, 1); // Allow minor floating point differences
    expect(result.tempos[0].ticks).toBe(0);
    expect(result.tempos[0].microsecondsPerBeat).toBeCloseTo(428571, 0);
  });

  it('should extract time signature events', () => {
    const midi = new Midi();
    midi.header.timeSignatures.push({
      ticks: 0,
      timeSignature: [3, 4],
      measures: 0,
    });
    const buffer = midi.toArray();

    const result = parseMidiFile(buffer);

    expect(result.timeSignatures).toHaveLength(1);
    expect(result.timeSignatures[0].numerator).toBe(3);
    expect(result.timeSignatures[0].denominator).toBe(4);
    expect(result.timeSignatures[0].ticks).toBe(0);
  });

  it('should extract key signature when present', () => {
    // Note: @tonejs/midi has issues round-tripping key signatures through encode/decode
    // For now, just test that we handle key signature data when it exists
    const midi = new Midi();
    const buffer = midi.toArray();

    // Parse it and manually add a key signature to the parsed object
    const parsed = new Midi(buffer);
    parsed.header.keySignatures.push({
      ticks: 0,
      key: 'G',
      scale: 'major',
    });

    const result = parseMidiFile(parsed.toArray());

    // The key signature should be extracted
    expect(result.keySignature).toBeDefined();
    expect(result.keySignature?.confidence).toBe(1.0);
  });

  it('should extract notes from MIDI file', () => {
    const midi = new Midi();
    const track = midi.addTrack();
    track.addNote({
      midi: 60, // C4
      time: 0,
      duration: 0.5,
      velocity: 0.8,
    });
    track.addNote({
      midi: 64, // E4
      time: 0.5,
      duration: 0.5,
      velocity: 0.6,
    });
    const buffer = midi.toArray();

    const result = parseMidiFile(buffer);

    expect(result.notes).toHaveLength(2);
    expect(result.notes[0].midi).toBe(60);
    expect(result.notes[0].name).toBe('C4');
    expect(result.notes[0].velocity).toBeGreaterThan(90); // 0.8 * 127 ≈ 102
    expect(result.notes[0].velocity).toBeLessThan(110);
    expect(result.notes[1].midi).toBe(64);
    expect(result.notes[1].name).toBe('E4');
    expect(result.notes[1].velocity).toBeGreaterThan(70); // 0.6 * 127 ≈ 76
    expect(result.notes[1].velocity).toBeLessThan(80);
  });

  it('should handle MIDI files with no key signature', () => {
    const midi = new Midi();
    const buffer = midi.toArray();

    const result = parseMidiFile(buffer);

    expect(result.keySignature).toBeUndefined();
  });

  it('should extract notes from multiple tracks', () => {
    const midi = new Midi();
    const track1 = midi.addTrack();
    track1.addNote({ midi: 60, time: 0, duration: 0.5 });
    const track2 = midi.addTrack();
    track2.addNote({ midi: 64, time: 0, duration: 0.5 });
    const buffer = midi.toArray();

    const result = parseMidiFile(buffer);

    expect(result.notes).toHaveLength(2);
  });
});
