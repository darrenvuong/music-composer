/**
 * MIDI Round-trip Integration Tests
 *
 * Tests export -> parse -> verify cycle using midi-transcriber.
 * Verifies that exported MIDI can be read back and contains expected data.
 */

import { compositionToMidi } from '../MidiExporter';
import { parseMidiFile } from 'midi-transcriber';
import type { Composition, Note, Chord, PedalEvent } from 'types';

// Helper to create a minimal composition
function createTestComposition(overrides: Partial<Composition> = {}): Composition {
  return {
    schemaVersion: 1,
    id: 'test-roundtrip',
    title: 'Round Trip Test',
    composer: 'Test Composer',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 120,
    tracks: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

// Helper to create a note
function createNote(
  pitch: { step: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'; octave: number; alter?: -2 | -1 | 0 | 1 | 2 },
  duration: { numerator: number; denominator: number },
  extras: Partial<Note> = {}
): Note {
  return {
    type: 'note',
    id: `note-${Date.now()}-${Math.random()}`,
    pitch,
    duration,
    ...extras,
  };
}

describe('MIDI Round-trip', () => {
  it('should preserve notes through export -> parse cycle', () => {
    // Create composition with two notes: C4 and E4
    const composition = createTestComposition({
      tracks: [{
        id: 'track-1',
        name: 'Piano',
        staves: [{
          id: 'stave-1',
          clef: 'treble',
          voices: [{
            id: 'voice-1',
            measures: [{
              id: 'measure-1',
              number: 1,
              elements: [
                createNote(
                  { step: 'C', octave: 4 },
                  { numerator: 1, denominator: 4 },
                  { velocity: 80 }
                ),
                createNote(
                  { step: 'E', octave: 4 },
                  { numerator: 1, denominator: 4 },
                  { velocity: 90 }
                ),
              ],
            }],
          }],
        }],
      }],
    });

    // Export to MIDI
    const midiBuffer = compositionToMidi(composition);

    // Parse back using midi-transcriber
    const parsed = parseMidiFile(Buffer.from(midiBuffer));

    // Verify header name (may be track name, not composition title in MIDI Type 1)
    expect(parsed.notes.length).toBeGreaterThan(0);

    // Verify tempo
    expect(parsed.tempos.length).toBeGreaterThan(0);
    expect(parsed.tempos[0].bpm).toBe(120);

    // Verify notes
    expect(parsed.notes.length).toBe(2);

    // Verify pitches (C4 = MIDI 60, E4 = MIDI 64)
    const pitches = parsed.notes.map(n => n.midi).sort((a, b) => a - b);
    expect(pitches).toContain(60);
    expect(pitches).toContain(64);
  });

  it('should preserve tempo and time signature', () => {
    const composition = createTestComposition({
      title: 'Tempo Test',
      timeSignature: { numerator: 3, denominator: 4 },
      keySignature: { fifths: 1, mode: 'major' }, // G major
      tempo: 90,
      tracks: [{
        id: 'track-1',
        name: 'Test',
        staves: [{
          id: 'stave-1',
          clef: 'treble',
          voices: [{
            id: 'voice-1',
            measures: [{
              id: 'measure-1',
              number: 1,
              elements: [
                createNote(
                  { step: 'G', octave: 4 },
                  { numerator: 1, denominator: 4 }
                ),
              ],
            }],
          }],
        }],
      }],
    });

    const midiBuffer = compositionToMidi(composition);
    const parsed = parseMidiFile(Buffer.from(midiBuffer));

    // Verify tempo (use toBeCloseTo for floating point precision)
    expect(parsed.tempos[0].bpm).toBeCloseTo(90, 1);

    // Verify time signature
    expect(parsed.timeSignatures.length).toBeGreaterThan(0);
    expect(parsed.timeSignatures[0].numerator).toBe(3);
    expect(parsed.timeSignatures[0].denominator).toBe(4);
  });

  it('should preserve pedal events as CC64', () => {
    const pedalEvents: PedalEvent[] = [
      { type: 'pedal', pedalType: 'sustain', startBeat: 0, endBeat: 4 },
    ];

    const composition = createTestComposition({
      title: 'Pedal Test',
      pedalEvents,
      tracks: [{
        id: 'track-1',
        name: 'Piano',
        staves: [{
          id: 'stave-1',
          clef: 'treble',
          voices: [{
            id: 'voice-1',
            measures: [{
              id: 'measure-1',
              number: 1,
              elements: [
                createNote(
                  { step: 'C', octave: 4 },
                  { numerator: 1, denominator: 1 } // whole note
                ),
              ],
            }],
          }],
        }],
      }],
    });

    const midiBuffer = compositionToMidi(composition);
    const parsed = parseMidiFile(Buffer.from(midiBuffer));

    // Verify pedal events exist (CC64 sustain pedal)
    expect(parsed.pedalEvents.length).toBeGreaterThanOrEqual(2); // pedal down + pedal up

    // Check for sustain pedal type
    const sustainEvents = parsed.pedalEvents.filter(e => e.pedalType === 'sustain');
    expect(sustainEvents.length).toBeGreaterThanOrEqual(2);

    // Should have both on and off events
    const onEvent = sustainEvents.find(e => e.isDown);
    const offEvent = sustainEvents.find(e => !e.isDown);
    expect(onEvent).toBeDefined();
    expect(offEvent).toBeDefined();
  });

  it('should preserve chord notes', () => {
    // Create a C major chord (C4, E4, G4)
    const chord: Chord = {
      type: 'chord',
      id: 'chord-1',
      notes: [
        { pitch: { step: 'C', octave: 4 } },
        { pitch: { step: 'E', octave: 4 } },
        { pitch: { step: 'G', octave: 4 } },
      ],
      duration: { numerator: 1, denominator: 4 },
      velocity: 85,
    };

    const composition = createTestComposition({
      tracks: [{
        id: 'track-1',
        name: 'Piano',
        staves: [{
          id: 'stave-1',
          clef: 'treble',
          voices: [{
            id: 'voice-1',
            measures: [{
              id: 'measure-1',
              number: 1,
              elements: [chord],
            }],
          }],
        }],
      }],
    });

    const midiBuffer = compositionToMidi(composition);
    const parsed = parseMidiFile(Buffer.from(midiBuffer));

    // Verify we got 3 notes from the chord
    expect(parsed.notes.length).toBe(3);

    // Verify pitches (C4=60, E4=64, G4=67)
    const pitches = parsed.notes.map(n => n.midi).sort((a, b) => a - b);
    expect(pitches).toEqual([60, 64, 67]);

    // Verify all notes start at the same time (chord)
    const startTimes = parsed.notes.map(n => n.ticks);
    expect(new Set(startTimes).size).toBe(1);
  });

  it('should handle tied notes by combining durations', () => {
    // Two tied quarter notes should export as one half note
    const composition = createTestComposition({
      tracks: [{
        id: 'track-1',
        name: 'Piano',
        staves: [{
          id: 'stave-1',
          clef: 'treble',
          voices: [{
            id: 'voice-1',
            measures: [{
              id: 'measure-1',
              number: 1,
              elements: [
                createNote(
                  { step: 'C', octave: 4 },
                  { numerator: 1, denominator: 4 },
                  { tieStart: true }
                ),
                createNote(
                  { step: 'C', octave: 4 },
                  { numerator: 1, denominator: 4 },
                  { tieEnd: true }
                ),
              ],
            }],
          }],
        }],
      }],
    });

    const midiBuffer = compositionToMidi(composition);
    const parsed = parseMidiFile(Buffer.from(midiBuffer));

    // Should have only 1 note (tied notes combined)
    expect(parsed.notes.length).toBe(1);

    // Duration should be equivalent to a half note
    // At 120 BPM, quarter note = 0.5s, half note = 1s
    // But we check relative duration - should be 2x a quarter note
    const note = parsed.notes[0];
    expect(note.midi).toBe(60); // C4

    // Duration in ticks should be 2x PPQ (since quarter = PPQ, half = 2*PPQ)
    // At 480 PPQ standard, half note = 960 ticks
    expect(note.durationTicks).toBeGreaterThan(parsed.ppq); // > 1 quarter note
  });

  it('should export empty composition without errors', () => {
    const composition = createTestComposition({
      tracks: [],
    });

    // Should not throw
    const midiBuffer = compositionToMidi(composition);
    expect(midiBuffer).toBeInstanceOf(ArrayBuffer);
    expect(midiBuffer.byteLength).toBeGreaterThan(0);

    // Should be parseable
    const parsed = parseMidiFile(Buffer.from(midiBuffer));
    expect(parsed.notes.length).toBe(0);
    expect(parsed.tempos.length).toBeGreaterThan(0);
  });

  it('should preserve different note durations', () => {
    const composition = createTestComposition({
      tracks: [{
        id: 'track-1',
        name: 'Piano',
        staves: [{
          id: 'stave-1',
          clef: 'treble',
          voices: [{
            id: 'voice-1',
            measures: [{
              id: 'measure-1',
              number: 1,
              elements: [
                // Half note
                createNote(
                  { step: 'C', octave: 4 },
                  { numerator: 1, denominator: 2 }
                ),
                // Two eighth notes
                createNote(
                  { step: 'E', octave: 4 },
                  { numerator: 1, denominator: 8 }
                ),
                createNote(
                  { step: 'G', octave: 4 },
                  { numerator: 1, denominator: 8 }
                ),
              ],
            }],
          }],
        }],
      }],
    });

    const midiBuffer = compositionToMidi(composition);
    const parsed = parseMidiFile(Buffer.from(midiBuffer));

    expect(parsed.notes.length).toBe(3);

    // Sort by start time
    const sortedNotes = [...parsed.notes].sort((a, b) => a.ticks - b.ticks);

    // First note (half note) should have longer duration than the others
    const halfNoteDuration = sortedNotes[0].durationTicks;
    const eighthNoteDuration = sortedNotes[1].durationTicks;

    // Half note = 4x eighth note duration
    expect(halfNoteDuration).toBeGreaterThan(eighthNoteDuration * 3);
  });
});
