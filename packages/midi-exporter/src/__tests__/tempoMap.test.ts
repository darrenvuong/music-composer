/**
 * Tests for beatsToSecondsWithTempoMap - tempo-aware beat-to-seconds conversion.
 */

import { beatsToSecondsWithTempoMap } from '../MidiExporter';
import { TempoEvent } from 'types';

describe('beatsToSecondsWithTempoMap', () => {
  it('should fall back to simple calculation with no tempo events', () => {
    expect(beatsToSecondsWithTempoMap(4, [], 120)).toBeCloseTo(2.0, 5);
  });

  it('should handle a single immediate tempo change', () => {
    const events: TempoEvent[] = [
      { type: 'tempo', changeType: 'immediate', beat: 2, tempo: 60 },
    ];
    // 2 beats at 120 BPM (1s) + 2 beats at 60 BPM (2s) = 3s
    expect(beatsToSecondsWithTempoMap(4, events, 120)).toBeCloseTo(3.0, 5);
  });

  it('should handle multiple tempo changes', () => {
    const events: TempoEvent[] = [
      { type: 'tempo', changeType: 'immediate', beat: 2, tempo: 60 },
      { type: 'tempo', changeType: 'immediate', beat: 4, tempo: 240 },
    ];
    // 0-2: 1s, 2-4: 2s, 4-6: 0.5s = 3.5s
    expect(beatsToSecondsWithTempoMap(6, events, 120)).toBeCloseTo(3.5, 5);
  });

  it('should return 0 for beat 0', () => {
    const events: TempoEvent[] = [
      { type: 'tempo', changeType: 'immediate', beat: 4, tempo: 60 },
    ];
    expect(beatsToSecondsWithTempoMap(0, events, 120)).toBe(0);
  });

  it('should ignore non-immediate tempo events for time calculation', () => {
    const events: TempoEvent[] = [
      { type: 'tempo', changeType: 'ritardando', beat: 2, tempo: 60, duration: 4 },
    ];
    expect(beatsToSecondsWithTempoMap(4, events, 120)).toBeCloseTo(2.0, 5);
  });
});
