import { isSoftPedalActive, getVolumeAtTime } from '../expressionHelpers';
import type { PedalEvent, VolumeEvent } from 'types';

describe('isSoftPedalActive', () => {
  it('returns false when no pedal events are provided', () => {
    expect(isSoftPedalActive(1.0, undefined, 120)).toBe(false);
    expect(isSoftPedalActive(1.0, [], 120)).toBe(false);
  });

  it('returns false when only non-soft pedals are present', () => {
    const pedalEvents: PedalEvent[] = [
      { type: 'pedal', pedalType: 'sustain', startBeat: 0, endBeat: 4 },
    ];
    expect(isSoftPedalActive(1.0, pedalEvents, 120)).toBe(false);
  });

  it('returns true when noteStartTime falls inside a soft pedal window', () => {
    // tempo=120 → quarter note = 0.5s, so startBeat=2 → 1.0s, endBeat=4 → 2.0s
    const pedalEvents: PedalEvent[] = [
      { type: 'pedal', pedalType: 'soft', startBeat: 2, endBeat: 4 },
    ];
    expect(isSoftPedalActive(1.5, pedalEvents, 120)).toBe(true);
  });

  it('treats startBeat as inclusive and endBeat as exclusive', () => {
    const pedalEvents: PedalEvent[] = [
      { type: 'pedal', pedalType: 'soft', startBeat: 2, endBeat: 4 },
    ];
    // 1.0s == pedalStart (inclusive)
    expect(isSoftPedalActive(1.0, pedalEvents, 120)).toBe(true);
    // 2.0s == pedalEnd (exclusive)
    expect(isSoftPedalActive(2.0, pedalEvents, 120)).toBe(false);
  });

  it('returns false when noteStartTime is outside every soft pedal window', () => {
    const pedalEvents: PedalEvent[] = [
      { type: 'pedal', pedalType: 'soft', startBeat: 0, endBeat: 2 },
      { type: 'pedal', pedalType: 'soft', startBeat: 4, endBeat: 6 },
    ];
    expect(isSoftPedalActive(1.5, pedalEvents, 120)).toBe(false);
  });

  it('scales beats by tempo: same beats → different times at different tempos', () => {
    const pedalEvents: PedalEvent[] = [
      { type: 'pedal', pedalType: 'soft', startBeat: 1, endBeat: 2 },
    ];
    // At 60 BPM: beat 1 = 1.0s, beat 2 = 2.0s — 1.5s falls inside
    expect(isSoftPedalActive(1.5, pedalEvents, 60)).toBe(true);
    // At 240 BPM: beat 1 = 0.25s, beat 2 = 0.5s — 1.5s is well past it
    expect(isSoftPedalActive(1.5, pedalEvents, 240)).toBe(false);
  });
});

describe('getVolumeAtTime', () => {
  it('returns 1.0 when no volume events are provided', () => {
    expect(getVolumeAtTime(1.0, undefined, 120)).toBe(1.0);
    expect(getVolumeAtTime(1.0, [], 120)).toBe(1.0);
  });

  it('returns 1.0 when all events are after the note start time', () => {
    const events: VolumeEvent[] = [
      { type: 'volume', volumeType: 'volume', beat: 4, value: 0.5 },
    ];
    // beat 4 at 120 BPM = 2.0s, which is after 1.0s — so volume stays at default
    expect(getVolumeAtTime(1.0, events, 120)).toBe(1.0);
  });

  it('uses the most recent CC7 volume value before noteStartTime', () => {
    const events: VolumeEvent[] = [
      { type: 'volume', volumeType: 'volume', beat: 0, value: 0.8 },
      { type: 'volume', volumeType: 'volume', beat: 2, value: 0.5 },
      { type: 'volume', volumeType: 'volume', beat: 6, value: 0.3 }, // after our query time
    ];
    // tempo=120 → noteStartTime=1.5s falls between beat 2 (1.0s) and beat 6 (3.0s)
    // Latest applied event is beat=2, value=0.5
    expect(getVolumeAtTime(1.5, events, 120)).toBeCloseTo(0.5);
  });

  it('multiplies CC7 volume and CC11 expression', () => {
    const events: VolumeEvent[] = [
      { type: 'volume', volumeType: 'volume', beat: 0, value: 0.8 },
      { type: 'volume', volumeType: 'expression', beat: 0, value: 0.5 },
    ];
    expect(getVolumeAtTime(1.0, events, 120)).toBeCloseTo(0.4); // 0.8 * 0.5
  });

  it('tracks volume and expression independently — last value of each wins', () => {
    const events: VolumeEvent[] = [
      { type: 'volume', volumeType: 'volume', beat: 0, value: 1.0 },
      { type: 'volume', volumeType: 'expression', beat: 1, value: 0.6 },
      { type: 'volume', volumeType: 'volume', beat: 2, value: 0.5 },
      // Expression stays at 0.6 because the last 'expression' event is at beat 1
    ];
    // noteStartTime well after beat 2 — both events apply
    expect(getVolumeAtTime(2.0, events, 120)).toBeCloseTo(0.3); // 0.5 * 0.6
  });

  it('treats events at exactly noteStartTime as applied (inclusive)', () => {
    const events: VolumeEvent[] = [
      // beat=2 at 120 BPM = 1.0s
      { type: 'volume', volumeType: 'volume', beat: 2, value: 0.5 },
    ];
    expect(getVolumeAtTime(1.0, events, 120)).toBeCloseTo(0.5);
  });
});
