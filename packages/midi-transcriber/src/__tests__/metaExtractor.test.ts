/**
 * Tests for meta extractor
 */

import { extractMeta } from '../metaExtractor';
import type { ParsedMIDI } from '../types';

describe('extractMeta', () => {
  it('should use defaults when no meta events are present', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [],
      timeSignatures: [],
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.tempo).toBe(120); // Default tempo
    expect(result.timeSignatureNumerator).toBe(4); // Default time signature
    expect(result.timeSignatureDenominator).toBe(4);
    expect(result.keySignature).toBeUndefined();
  });

  it('should extract tempo from tempo events', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [
        { ticks: 0, bpm: 140, microsecondsPerBeat: 428571 },
      ],
      timeSignatures: [],
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.tempo).toBe(140);
  });

  it('should extract time signature from time signature events', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [],
      timeSignatures: [
        { ticks: 0, numerator: 3, denominator: 4 },
      ],
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.timeSignatureNumerator).toBe(3);
    expect(result.timeSignatureDenominator).toBe(4);
  });

  it('should extract key signature when present', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [],
      timeSignatures: [],
      keySignature: {
        key: 'G',
        scale: 'major',
        sharpsFlats: 1,
        confidence: 1.0,
      },
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.keySignature).toBeDefined();
    expect(result.keySignature?.key).toBe('G');
    expect(result.keySignature?.scale).toBe('major');
    expect(result.keySignature?.sharpsFlats).toBe(1);
    expect(result.keySignature?.confidence).toBe(1.0);
  });

  it('should use first tempo event when multiple are present', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [
        { ticks: 0, bpm: 120, microsecondsPerBeat: 500000 },
        { ticks: 1920, bpm: 140, microsecondsPerBeat: 428571 },
      ],
      timeSignatures: [],
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.tempo).toBe(120); // First tempo event
  });

  it('should use first time signature when multiple are present', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [],
      timeSignatures: [
        { ticks: 0, numerator: 4, denominator: 4 },
        { ticks: 1920, numerator: 3, denominator: 4 },
      ],
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.timeSignatureNumerator).toBe(4);
    expect(result.timeSignatureDenominator).toBe(4);
  });

  it('should handle complete meta data', () => {
    const parsedMidi: ParsedMIDI = {
      ppq: 480,
      tempos: [
        { ticks: 0, bpm: 132, microsecondsPerBeat: 454545 },
      ],
      timeSignatures: [
        { ticks: 0, numerator: 6, denominator: 8 },
      ],
      keySignature: {
        key: 'Eb',
        scale: 'major',
        sharpsFlats: -3,
        confidence: 1.0,
      },
      notes: [],
      pedalEvents: [],
      volumeEvents: [],
      trackCount: 0,
      trackNames: [],
    };

    const result = extractMeta(parsedMidi);

    expect(result.tempo).toBe(132);
    expect(result.timeSignatureNumerator).toBe(6);
    expect(result.timeSignatureDenominator).toBe(8);
    expect(result.keySignature?.key).toBe('Eb');
    expect(result.keySignature?.scale).toBe('major');
    expect(result.keySignature?.sharpsFlats).toBe(-3);
  });
});
