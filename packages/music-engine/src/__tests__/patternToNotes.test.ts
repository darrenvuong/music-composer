import type { DrumPattern, DrumKit } from 'types';
import {
  drumPatternToScheduledNotes,
  createEmptyPattern,
  togglePatternStep,
} from '../drums/patternToNotes';

// Minimal kit fixture with 2 sounds
const testKit: DrumKit = {
  id: 'test-kit',
  name: 'Test Kit',
  category: 'acoustic',
  sounds: [
    { id: 'kick', name: 'Kick', midiNote: 36, shortLabel: 'K' },
    { id: 'snare', name: 'Snare', midiNote: 38, shortLabel: 'S' },
  ],
};

function makePattern(overrides: Partial<DrumPattern> = {}): DrumPattern {
  return {
    id: 'test-pattern',
    name: 'Test',
    stepsPerBar: 8,
    bars: 1,
    grid: {},
    kitId: 'test-kit',
    ...overrides,
  };
}

describe('createEmptyPattern', () => {
  it('creates pattern with correct defaults', () => {
    const pattern = createEmptyPattern('acoustic');

    expect(pattern.id).toBeDefined();
    expect(pattern.name).toBe('New Pattern');
    expect(pattern.stepsPerBar).toBe(16);
    expect(pattern.bars).toBe(1);
    expect(pattern.grid).toEqual({});
    expect(pattern.kitId).toBe('acoustic');
    expect(pattern.loop).toBe(true);
  });

  it('accepts custom stepsPerBar and bars', () => {
    const pattern = createEmptyPattern('electronic', 32, 2);

    expect(pattern.stepsPerBar).toBe(32);
    expect(pattern.bars).toBe(2);
    expect(pattern.kitId).toBe('electronic');
  });

  it('generates unique IDs', () => {
    const p1 = createEmptyPattern('acoustic');
    const p2 = createEmptyPattern('acoustic');

    expect(p1.id).not.toBe(p2.id);
  });
});

describe('togglePatternStep', () => {
  it('turns on an empty step with default velocity', () => {
    const pattern = makePattern();
    const result = togglePatternStep(pattern, 'kick', 0);

    expect(result.grid['kick']?.[0]).toBe(100);
  });

  it('turns on a step with custom velocity', () => {
    const pattern = makePattern();
    const result = togglePatternStep(pattern, 'snare', 4, 80);

    expect(result.grid['snare']?.[4]).toBe(80);
  });

  it('turns off an active step', () => {
    const pattern = makePattern({
      grid: { kick: { 0: 100 } },
    });
    const result = togglePatternStep(pattern, 'kick', 0);

    expect(result.grid['kick']?.[0]).toBeUndefined();
  });

  it('does not mutate the original pattern', () => {
    const pattern = makePattern({ grid: { kick: { 0: 100 } } });
    const result = togglePatternStep(pattern, 'kick', 0);

    expect(pattern.grid['kick']?.[0]).toBe(100);
    expect(result.grid['kick']?.[0]).toBeUndefined();
  });

  it('preserves other sounds when toggling', () => {
    const pattern = makePattern({
      grid: { kick: { 0: 100 }, snare: { 4: 90 } },
    });
    const result = togglePatternStep(pattern, 'kick', 2);

    expect(result.grid['snare']?.[4]).toBe(90);
    expect(result.grid['kick']?.[0]).toBe(100);
    expect(result.grid['kick']?.[2]).toBe(100);
  });

  it('preserves other steps in the same sound', () => {
    const pattern = makePattern({
      grid: { kick: { 0: 100, 4: 80 } },
    });
    const result = togglePatternStep(pattern, 'kick', 0);

    expect(result.grid['kick']?.[0]).toBeUndefined();
    expect(result.grid['kick']?.[4]).toBe(80);
  });
});

describe('drumPatternToScheduledNotes', () => {
  const tempo = 120; // 120 BPM

  it('returns empty array for empty grid', () => {
    const pattern = makePattern();
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toEqual([]);
  });

  it('converts a single hit to a scheduled note', () => {
    const pattern = makePattern({
      grid: { kick: { 0: 100 } },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toHaveLength(1);
    expect(notes[0].id).toBe('test-pattern-kick-0');
    expect(notes[0].startTime).toBe(0);
    expect(notes[0].velocity).toBe(100);
    expect(notes[0].duration).toEqual({ numerator: 1, denominator: 8 });
  });

  it('calculates correct start times for different steps', () => {
    // 8 steps per bar, 120 BPM → step duration = (60/120) * (4/8) = 0.25s
    const pattern = makePattern({
      stepsPerBar: 8,
      grid: { kick: { 0: 100, 4: 100 } },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toHaveLength(2);
    expect(notes[0].startTime).toBeCloseTo(0);
    expect(notes[1].startTime).toBeCloseTo(1.0); // step 4 * 0.25s
  });

  it('offsets by startBeat', () => {
    const pattern = makePattern({
      grid: { kick: { 0: 100 } },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 2.0, tempo);

    expect(notes[0].startTime).toBeCloseTo(2.0);
  });

  it('converts multiple sounds', () => {
    const pattern = makePattern({
      grid: {
        kick: { 0: 100 },
        snare: { 4: 80 },
      },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toHaveLength(2);
    // Notes are sorted by startTime
    const kickNote = notes.find((n) => n.id!.includes('kick'));
    const snareNote = notes.find((n) => n.id!.includes('snare'));
    expect(kickNote?.velocity).toBe(100);
    expect(snareNote?.velocity).toBe(80);
  });

  it('skips sounds not in the kit', () => {
    const pattern = makePattern({
      grid: { 'nonexistent-sound': { 0: 100 } },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toHaveLength(0);
  });

  it('skips steps with velocity 0', () => {
    const pattern = makePattern({
      grid: { kick: { 0: 0, 1: 100 } },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toHaveLength(1);
    expect(notes[0].id).toContain('kick-1');
  });

  it('skips out-of-range step indices', () => {
    const pattern = makePattern({
      stepsPerBar: 8,
      bars: 1,
      grid: { kick: { 0: 100, 8: 100, [-1]: 100 } },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    expect(notes).toHaveLength(1);
    expect(notes[0].id).toContain('kick-0');
  });

  it('returns notes sorted by startTime', () => {
    const pattern = makePattern({
      grid: {
        snare: { 4: 80 },
        kick: { 0: 100 },
      },
    });
    const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

    for (let i = 1; i < notes.length; i++) {
      expect(notes[i].startTime).toBeGreaterThanOrEqual(notes[i - 1].startTime);
    }
  });

  describe('repeatCount', () => {
    it('defaults to 1 repeat (no looping)', () => {
      const pattern = makePattern({
        grid: { kick: { 0: 100 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

      expect(notes).toHaveLength(1);
    });

    it('repeats the pattern N times', () => {
      const pattern = makePattern({
        grid: { kick: { 0: 100 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo, 3);

      expect(notes).toHaveLength(3);
    });

    it('offsets repeated notes by pattern duration', () => {
      // 8 steps, 120 BPM → step = 0.25s → pattern = 8 * 0.25 = 2.0s
      const pattern = makePattern({
        stepsPerBar: 8,
        bars: 1,
        grid: { kick: { 0: 100 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo, 3);

      expect(notes[0].startTime).toBeCloseTo(0);
      expect(notes[1].startTime).toBeCloseTo(2.0);
      expect(notes[2].startTime).toBeCloseTo(4.0);
    });

    it('appends rep suffix to IDs for repeated notes', () => {
      const pattern = makePattern({
        grid: { kick: { 0: 100 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo, 3);

      expect(notes[0].id).toBe('test-pattern-kick-0');
      expect(notes[1].id).toBe('test-pattern-kick-0-rep1');
      expect(notes[2].id).toBe('test-pattern-kick-0-rep2');
    });

    it('handles multi-bar patterns with repeats', () => {
      // 8 steps/bar, 2 bars = 16 total steps, pattern duration = 16 * 0.25 = 4.0s
      const pattern = makePattern({
        stepsPerBar: 8,
        bars: 2,
        grid: { kick: { 0: 100, 8: 90 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo, 2);

      expect(notes).toHaveLength(4);
      // First rep: step 0 at 0s, step 8 at 2.0s
      // Second rep: step 0 at 4.0s, step 8 at 6.0s
      expect(notes[0].startTime).toBeCloseTo(0);
      expect(notes[1].startTime).toBeCloseTo(2.0);
      expect(notes[2].startTime).toBeCloseTo(4.0);
      expect(notes[3].startTime).toBeCloseTo(6.0);
    });
  });

  describe('pitch mapping', () => {
    it('maps kick MIDI note 36 to correct pitch', () => {
      const pattern = makePattern({
        grid: { kick: { 0: 100 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

      // MIDI 36 = C2
      expect(notes[0].pitch.step).toBe('C');
      expect(notes[0].pitch.octave).toBe(2);
    });

    it('maps snare MIDI note 38 to correct pitch', () => {
      const pattern = makePattern({
        grid: { snare: { 0: 100 } },
      });
      const notes = drumPatternToScheduledNotes(pattern, testKit, 0, tempo);

      // MIDI 38 = D2
      expect(notes[0].pitch.step).toBe('D');
      expect(notes[0].pitch.octave).toBe(2);
    });
  });

  describe('tempo affects timing', () => {
    it('faster tempo produces shorter step durations', () => {
      const pattern = makePattern({
        stepsPerBar: 8,
        grid: { kick: { 1: 100 } },
      });

      const slowNotes = drumPatternToScheduledNotes(pattern, testKit, 0, 60);
      const fastNotes = drumPatternToScheduledNotes(pattern, testKit, 0, 240);

      // At 60 BPM: step = (60/60) * (4/8) = 0.5s
      // At 240 BPM: step = (60/240) * (4/8) = 0.125s
      expect(slowNotes[0].startTime).toBeCloseTo(0.5);
      expect(fastNotes[0].startTime).toBeCloseTo(0.125);
    });
  });
});
