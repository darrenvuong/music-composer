import { Midi } from '@tonejs/midi';
import { compositionToMidi } from '../MidiExporter';
import { TempoEvent, TimeSignatureEvent, VolumeEvent, HairpinEvent } from 'types';
import { createNote, compositionWithElements } from './testHelpers';

const wholeNote = createNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 1 });

describe('Expression data export', () => {
  it('should export immediate tempo changes', () => {
    const composition = compositionWithElements(
      [wholeNote],
      { tempoEvents: [{ type: 'tempo', changeType: 'immediate', beat: 4, tempo: 140 } as TempoEvent] }
    );
    const parsed = new Midi(compositionToMidi(composition));
    expect(parsed.header.tempos.length).toBeGreaterThanOrEqual(2);
    const tempoAt4 = parsed.header.tempos.find(t => Math.abs(t.bpm - 140) < 0.1);
    expect(tempoAt4).toBeDefined();
  });

  it('should export ritardando as interpolated tempo steps', () => {
    const composition = compositionWithElements(
      [wholeNote],
      { tempoEvents: [{ type: 'tempo', changeType: 'ritardando', beat: 0, duration: 4, tempo: 80 } as TempoEvent] }
    );
    const parsed = new Midi(compositionToMidi(composition));
    // Base tempo + 11 interpolated steps (0..10)
    expect(parsed.header.tempos.length).toBeGreaterThanOrEqual(10);
    // Last interpolated tempo should be close to target (80)
    const tempos = parsed.header.tempos.sort((a, b) => a.ticks - b.ticks);
    const lastInterpolated = tempos[tempos.length - 1];
    expect(lastInterpolated.bpm).toBeCloseTo(80, 0);
  });

  it('should export fermata as slow then restore tempo', () => {
    const composition = compositionWithElements(
      [wholeNote],
      { tempoEvents: [{ type: 'tempo', changeType: 'fermata', beat: 2 } as TempoEvent] }
    );
    const parsed = new Midi(compositionToMidi(composition));
    // Should have base tempo + fermata slow + restore
    expect(parsed.header.tempos.length).toBeGreaterThanOrEqual(3);
    const fermataTempos = parsed.header.tempos.filter(t => t.bpm === 20);
    expect(fermataTempos.length).toBe(1);
  });

  it('should export time signature changes', () => {
    const composition = compositionWithElements(
      [wholeNote],
      {
        timeSignatureEvents: [
          { type: 'timeSignature', beat: 4, numerator: 3, denominator: 4 } as TimeSignatureEvent,
        ],
      }
    );
    const parsed = new Midi(compositionToMidi(composition));
    expect(parsed.header.timeSignatures.length).toBe(2);
    const changeSig = parsed.header.timeSignatures.find(
      ts => ts.timeSignature[0] === 3 && ts.timeSignature[1] === 4
    );
    expect(changeSig).toBeDefined();
  });

  it('should export volume events as CC7', () => {
    const composition = compositionWithElements(
      [wholeNote],
      {
        volumeEvents: [
          { type: 'volume', volumeType: 'volume', beat: 2, value: 0.8 } as VolumeEvent,
        ],
      }
    );
    const parsed = new Midi(compositionToMidi(composition));
    const noteTrack = parsed.tracks.find(t => t.notes.length > 0);
    expect(noteTrack).toBeDefined();
    const cc7 = noteTrack!.controlChanges[7];
    expect(cc7).toBeDefined();
    expect(cc7.length).toBe(1);
    expect(cc7[0].value).toBeCloseTo(0.8, 1);
  });

  it('should export expression events as CC11', () => {
    const composition = compositionWithElements(
      [wholeNote],
      {
        volumeEvents: [
          { type: 'volume', volumeType: 'expression', beat: 1, value: 0.6 } as VolumeEvent,
        ],
      }
    );
    const parsed = new Midi(compositionToMidi(composition));
    const noteTrack = parsed.tracks.find(t => t.notes.length > 0);
    expect(noteTrack).toBeDefined();
    const cc11 = noteTrack!.controlChanges[11];
    expect(cc11).toBeDefined();
    expect(cc11.length).toBe(1);
    expect(cc11[0].value).toBeCloseTo(0.6, 1);
  });

  it('should export crescendo as interpolated CC11 ramp', () => {
    const composition = compositionWithElements(
      [wholeNote],
      {
        hairpinEvents: [
          { type: 'hairpin', direction: 'crescendo', startBeat: 0, endBeat: 4 } as HairpinEvent,
        ],
      }
    );
    const parsed = new Midi(compositionToMidi(composition));
    const noteTrack = parsed.tracks.find(t => t.notes.length > 0);
    expect(noteTrack).toBeDefined();
    const cc11 = noteTrack!.controlChanges[11];
    expect(cc11).toBeDefined();
    // 16 points (0..15 inclusive)
    expect(cc11.length).toBe(16);
    // Values should increase from start to end
    expect(cc11[cc11.length - 1].value).toBeGreaterThan(cc11[0].value);
  });

  it('should export diminuendo as interpolated CC11 ramp', () => {
    const composition = compositionWithElements(
      [wholeNote],
      {
        hairpinEvents: [
          { type: 'hairpin', direction: 'diminuendo', startBeat: 0, endBeat: 4 } as HairpinEvent,
        ],
      }
    );
    const parsed = new Midi(compositionToMidi(composition));
    const noteTrack = parsed.tracks.find(t => t.notes.length > 0);
    expect(noteTrack).toBeDefined();
    const cc11 = noteTrack!.controlChanges[11];
    expect(cc11).toBeDefined();
    expect(cc11.length).toBe(16);
    // Values should decrease from start to end
    expect(cc11[0].value).toBeGreaterThan(cc11[cc11.length - 1].value);
  });
});
