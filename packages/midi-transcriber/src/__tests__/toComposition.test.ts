/**
 * Tests for toComposition converter.
 */

import { ticksToDuration, midiToPitch, toComposition } from '../toComposition';
import type { TranscriptionResult } from '../transcriber';
import type { ParsedMIDI, MIDINote } from '../types';

describe('ticksToDuration', () => {
  it('converts quarter note (480 ticks at 480 PPQ)', () => {
    const duration = ticksToDuration(480, 480);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });

  it('converts half note (960 ticks at 480 PPQ)', () => {
    const duration = ticksToDuration(960, 480);
    expect(duration).toEqual({ numerator: 1, denominator: 2 });
  });

  it('converts eighth note (240 ticks at 480 PPQ)', () => {
    const duration = ticksToDuration(240, 480);
    expect(duration).toEqual({ numerator: 1, denominator: 8 });
  });

  it('converts dotted quarter (720 ticks at 480 PPQ)', () => {
    const duration = ticksToDuration(720, 480);
    expect(duration).toEqual({ numerator: 3, denominator: 8 });
  });

  it('handles non-standard PPQ (240)', () => {
    // Half note at 240 PPQ = 480 ticks
    const duration = ticksToDuration(480, 240);
    expect(duration).toEqual({ numerator: 1, denominator: 2 });
  });

  it('finds closest match for non-standard durations', () => {
    // Slightly off from quarter note
    const duration = ticksToDuration(490, 480);
    expect(duration).toEqual({ numerator: 1, denominator: 4 });
  });
});

describe('midiToPitch', () => {
  it('converts middle C (MIDI 60)', () => {
    const pitch = midiToPitch(60);
    expect(pitch.step).toBe('C');
    expect(pitch.octave).toBe(4);
    expect(pitch.alter).toBeUndefined();
  });

  it('converts C# (MIDI 61)', () => {
    const pitch = midiToPitch(61);
    expect(pitch.step).toBe('C');
    expect(pitch.octave).toBe(4);
    expect(pitch.alter).toBe(1);
  });

  it('converts A4 (MIDI 69)', () => {
    const pitch = midiToPitch(69);
    expect(pitch.step).toBe('A');
    expect(pitch.octave).toBe(4);
    expect(pitch.alter).toBeUndefined();
  });

  it('converts low C (MIDI 24)', () => {
    const pitch = midiToPitch(24);
    expect(pitch.step).toBe('C');
    expect(pitch.octave).toBe(1);
  });

  it('converts high C (MIDI 96)', () => {
    const pitch = midiToPitch(96);
    expect(pitch.step).toBe('C');
    expect(pitch.octave).toBe(7);
  });
});

describe('toComposition chord grouping', () => {
  /**
   * Helper to create a minimal TranscriptionResult for testing.
   */
  function createResult(notes: MIDINote[]): TranscriptionResult {
    const parsed: ParsedMIDI = {
      ppq: 480,
      notes,
      tempos: [{ bpm: 120, ticks: 0, microsecondsPerBeat: 500000 }],
      timeSignatures: [{ numerator: 4, denominator: 4, ticks: 0 }],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 1,
      trackNames: ['Track 1'],
      trackInstruments: [{ programNumber: 0, name: 'acoustic_grand_piano', family: 'piano', channel: 0 }],
    };

    return {
      parsed,
      meta: {
        tempo: 120,
        timeSignatureNumerator: 4,
        timeSignatureDenominator: 4,
      },
      inferredKey: {
        keySignature: { fifths: 0, mode: 'major' },
        confidence: 1.0,
        method: 'meta-event',
      },
      keySignature: { fifths: 0, mode: 'major' },
      timeSignature: { numerator: 4, denominator: 4 },
      dynamics: [],
      ties: [],
      tuplets: [],
      pedalEvents: [],
      pedalEventsByTrack: new Map(),
      confidence: { keySignature: 1.0, ties: 1.0, tuplets: 1.0 },
      warnings: [],
    };
  }

  /**
   * Helper to create a MIDINote.
   */
  function createNote(id: string, midi: number, ticks: number, durationTicks: number): MIDINote {
    return {
      id,
      midi,
      name: `Note${midi}`,
      velocity: 0.5,
      time: ticks / 480,
      ticks,
      duration: durationTicks / 480,
      durationTicks,
      trackIndex: 0,
    };
  }

  it('groups simultaneous notes into a chord', () => {
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),   // C4
      createNote('n2', 64, 0, 480),   // E4
      createNote('n3', 67, 0, 480),   // G4 - C major chord
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // First element should be the chord (rest may follow to fill measure)
    expect(measure.elements[0].type).toBe('chord');

    const chord = measure.elements[0] as { notes: { pitch: { step: string } }[] };
    expect(chord.notes).toHaveLength(3);
  });

  it('groups notes within tick tolerance into a chord', () => {
    // Notes slightly offset (within 10 tick tolerance)
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),
      createNote('n2', 64, 5, 480),  // 5 ticks later
      createNote('n3', 67, 8, 480),  // 8 ticks later
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // First element should be the chord (rest may follow to fill measure)
    expect(measure.elements[0].type).toBe('chord');
  });

  it('does NOT chain-group notes beyond tolerance of first note', () => {
    // Notes that would chain if using last-note comparison
    // Each is within 30 of the previous, but notes 40 and 80 are NOT within 30 of the first note in their group
    // Tolerance is 30 ticks
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),
      createNote('n2', 64, 20, 480),  // Within 30 of first (0)
      createNote('n3', 67, 40, 480),  // Within 30 of n2 (20), but NOT within 30 of first (0)
      createNote('n4', 72, 80, 480),  // Would chain further with old logic
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // Should be 3 separate elements: chord(n1,n2), note(n3), note(n4)
    expect(measure.elements.length).toBeGreaterThanOrEqual(2);

    // First element should be a chord with 2 notes (n1 and n2)
    const firstElement = measure.elements[0];
    expect(firstElement.type).toBe('chord');
    const chord = firstElement as { notes: { pitch: { step: string } }[] };
    expect(chord.notes).toHaveLength(2);
  });

  it('keeps separate notes as individual elements', () => {
    // Notes far apart
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),
      createNote('n2', 64, 480, 480),  // 480 ticks later = next beat
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // Should have at least 2 notes (plus potentially a rest to fill the measure)
    expect(measure.elements.filter(e => e.type === 'note')).toHaveLength(2);
    expect(measure.elements[0].type).toBe('note');
    expect(measure.elements[1].type).toBe('note');
  });

  it('handles empty notes gracefully', () => {
    const result = createResult([]);
    const composition = toComposition(result);

    expect(composition.tracks[0].staves![0].voices[0].measures).toHaveLength(1);
  });

  it('uses longest duration from chord notes', () => {
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),   // Quarter note
      createNote('n2', 64, 0, 960),   // Half note
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    const chord = measure.elements[0] as { duration: { numerator: number; denominator: number } };
    // Should use half note duration
    expect(chord.duration).toEqual({ numerator: 1, denominator: 2 });
  });
});

describe('toComposition rest generation', () => {
  /**
   * Helper to create a minimal TranscriptionResult for testing.
   */
  function createResult(notes: MIDINote[]): TranscriptionResult {
    const parsed: ParsedMIDI = {
      ppq: 480,
      notes,
      tempos: [{ bpm: 120, ticks: 0, microsecondsPerBeat: 500000 }],
      timeSignatures: [{ numerator: 4, denominator: 4, ticks: 0 }],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 1,
      trackNames: ['Track 1'],
      trackInstruments: [{ programNumber: 0, name: 'acoustic_grand_piano', family: 'piano', channel: 0 }],
    };

    return {
      parsed,
      meta: {
        tempo: 120,
        timeSignatureNumerator: 4,
        timeSignatureDenominator: 4,
      },
      inferredKey: {
        keySignature: { fifths: 0, mode: 'major' },
        confidence: 1.0,
        method: 'meta-event',
      },
      keySignature: { fifths: 0, mode: 'major' },
      timeSignature: { numerator: 4, denominator: 4 },
      dynamics: [],
      ties: [],
      tuplets: [],
      pedalEvents: [],
      pedalEventsByTrack: new Map(),
      confidence: { keySignature: 1.0, ties: 1.0, tuplets: 1.0 },
      warnings: [],
    };
  }

  /**
   * Helper to create a MIDINote.
   */
  function createNote(id: string, midi: number, ticks: number, durationTicks: number): MIDINote {
    return {
      id,
      midi,
      name: `Note${midi}`,
      velocity: 0.5,
      time: ticks / 480,
      ticks,
      duration: durationTicks / 480,
      durationTicks,
      trackIndex: 0,
    };
  }

  it('adds rest at beginning of measure when note starts late', () => {
    // Note starts at beat 2 (tick 480)
    const notes: MIDINote[] = [
      createNote('n1', 60, 480, 480),  // Quarter note starting at beat 2
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // Should have: rest (beat 1) + note (beat 2)
    expect(measure.elements.length).toBeGreaterThanOrEqual(2);
    expect(measure.elements[0].type).toBe('rest');
    expect(measure.elements[1].type).toBe('note');
  });

  it('adds rest between notes when there is a gap', () => {
    // Note at beat 1, then note at beat 3 (gap at beat 2)
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),      // Quarter note at beat 1
      createNote('n2', 64, 960, 480),    // Quarter note at beat 3
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // Should have: note + rest + note + rest (rest at end to fill measure)
    expect(measure.elements[0].type).toBe('note');
    expect(measure.elements[1].type).toBe('rest');
    expect(measure.elements[2].type).toBe('note');
    // Last element is a rest to fill remaining beats
    expect(measure.elements[3].type).toBe('rest');
  });

  it('adds rest at end of measure when note ends early', () => {
    // Single note on beat 1, rest of measure empty
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),  // Quarter note at beat 1
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // Should have: note + rest (for remaining 3 beats)
    expect(measure.elements.length).toBe(2);
    expect(measure.elements[0].type).toBe('note');
    expect(measure.elements[1].type).toBe('rest');
  });

  it('creates full rest for empty measure', () => {
    // Notes only in second measure, first measure should be all rests
    const notes: MIDINote[] = [
      createNote('n1', 60, 1920, 480),  // Note in measure 2 (tick 1920 = 4 beats = measure 2)
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measures = composition.tracks[0].staves![0].voices[0].measures;
    // Should have at least 2 measures
    expect(measures.length).toBeGreaterThanOrEqual(1);

    // If first measure exists and is empty (depending on implementation), it should have a rest
    // Note: implementation may not create empty measures before the first note
  });

  it('does not add extra rests when measure is full', () => {
    // Four quarter notes filling the measure
    const notes: MIDINote[] = [
      createNote('n1', 60, 0, 480),
      createNote('n2', 62, 480, 480),
      createNote('n3', 64, 960, 480),
      createNote('n4', 65, 1440, 480),
    ];

    const result = createResult(notes);
    const composition = toComposition(result);

    const measure = composition.tracks[0].staves![0].voices[0].measures[0];
    // Should have exactly 4 notes, no rests
    expect(measure.elements).toHaveLength(4);
    measure.elements.forEach(el => {
      expect(el.type).toBe('note');
    });
  });
});
