/**
 * Key signature detection using the Krumhansl-Schmuckler algorithm.
 *
 * This module analyzes pitch distribution in MIDI notes and correlates it with
 * psychoacoustic key profiles to determine the most likely key signature.
 */
import type { MIDINote } from './types';
import type { KeySignature } from 'types';

/**
 * Result of key detection from pitch analysis
 */
export interface InferredKey {
  /** Detected key signature (undefined if unable to determine) */
  keySignature: KeySignature | undefined;
  /** Confidence score 0-1 (higher = more reliable) */
  confidence: number;
  /** Method used for detection */
  method: 'pitch-histogram' | 'meta-event';
  /** Normalized pitch class distribution (0-1 values, sums to 1) */
  pitchDistribution?: Record<string, number>;
}

/**
 * Krumhansl-Kessler key profiles (psychoacoustically derived)
 * Index 0 = tonic, higher values indicate more important scale degrees
 * These profiles represent the "stability" or prominence of each pitch class
 * in the context of a given key.
 */
const MAJOR_PROFILE = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR_PROFILE = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

/** Pitch class names for output */
const PITCH_CLASSES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

/**
 * Map pitch class index to circle of fifths position for MAJOR keys
 * Range: -7 (Cb) to +7 (C#) for common keys
 */
const PITCH_TO_FIFTHS_MAJOR: Record<number, number> = {
  0: 0, // C major
  1: 7, // C# major (could also be Db = -5)
  2: 2, // D major
  3: -3, // Eb major (could also be D# = 9)
  4: 4, // E major
  5: -1, // F major
  6: 6, // F# major (could also be Gb = -6)
  7: 1, // G major
  8: -4, // Ab major (could also be G# = 8)
  9: 3, // A major
  10: -2, // Bb major (could also be A# = 10)
  11: 5, // B major
};

/**
 * Map pitch class index to circle of fifths position for MINOR keys
 * Minor keys share the same fifths value as their relative major
 * (e.g., A minor = 0, same as C major; E minor = 1, same as G major)
 */
const PITCH_TO_FIFTHS_MINOR: Record<number, number> = {
  0: -3, // C minor (relative of Eb major)
  1: 4, // C# minor (relative of E major)
  2: -1, // D minor (relative of F major)
  3: 6, // D# minor / Eb minor (relative of F#/Gb major)
  4: 1, // E minor (relative of G major)
  5: -4, // F minor (relative of Ab major)
  6: 3, // F# minor (relative of A major)
  7: -2, // G minor (relative of Bb major)
  8: 5, // G# minor (relative of B major)
  9: 0, // A minor (relative of C major)
  10: 7, // A# minor / Bb minor (relative of C#/Db major)
  11: 2, // B minor (relative of D major)
};

/**
 * Detect key signature from a set of MIDI notes using pitch histogram analysis.
 *
 * Uses the Krumhansl-Schmuckler algorithm which correlates the pitch distribution
 * with known major and minor key profiles to find the best match.
 *
 * @param notes Array of MIDI notes to analyze
 * @returns Inferred key with confidence score and pitch distribution
 */
export function detectKeyFromNotes(notes: MIDINote[]): InferredKey {
  // Handle empty input
  if (notes.length === 0) {
    return {
      keySignature: undefined,
      confidence: 0,
      method: 'pitch-histogram',
    };
  }

  // Build pitch class histogram weighted by duration
  const histogram = new Array(12).fill(0);
  let totalDuration = 0;

  for (const note of notes) {
    const pitchClass = note.midi % 12;
    histogram[pitchClass] += note.durationTicks;
    totalDuration += note.durationTicks;
  }

  // Handle edge case of zero total duration
  if (totalDuration === 0) {
    return {
      keySignature: undefined,
      confidence: 0,
      method: 'pitch-histogram',
    };
  }

  // Normalize histogram to sum to 1.0
  const normalized = histogram.map((count) => count / totalDuration);

  // Build normalized pitch distribution for output
  const pitchDistribution: Record<string, number> = {};
  for (let i = 0; i < 12; i++) {
    pitchDistribution[PITCH_CLASSES[i]] = normalized[i];
  }

  // Find best key by Pearson correlation with key profiles
  let bestCorrelation = -Infinity;
  let bestKey: { pitchClass: number; mode: 'major' | 'minor' } | null = null;

  for (let tonic = 0; tonic < 12; tonic++) {
    // Try major key
    const majorCorr = pearsonCorrelation(
      normalized,
      rotateProfile(MAJOR_PROFILE, tonic)
    );
    if (majorCorr > bestCorrelation) {
      bestCorrelation = majorCorr;
      bestKey = { pitchClass: tonic, mode: 'major' };
    }

    // Try minor key
    const minorCorr = pearsonCorrelation(
      normalized,
      rotateProfile(MINOR_PROFILE, tonic)
    );
    if (minorCorr > bestCorrelation) {
      bestCorrelation = minorCorr;
      bestKey = { pitchClass: tonic, mode: 'minor' };
    }
  }

  // Convert correlation to confidence score
  // Typical correlations: 0.3-0.5 (weak), 0.5-0.7 (moderate), 0.7-0.95 (strong)
  // Map to 0-1 where correlation < 0.3 = ~0 confidence
  const confidence = Math.max(0, Math.min(1, (bestCorrelation - 0.3) / 0.65));

  // Return low confidence result if we couldn't find a good match
  if (!bestKey || confidence < 0.1) {
    return {
      keySignature: undefined,
      confidence: Math.max(0, confidence),
      method: 'pitch-histogram',
      pitchDistribution,
    };
  }

  // Convert pitch class to circle of fifths representation
  // Major and minor keys use different mappings (minor uses relative major's fifths)
  const fifths =
    bestKey.mode === 'major'
      ? PITCH_TO_FIFTHS_MAJOR[bestKey.pitchClass]
      : PITCH_TO_FIFTHS_MINOR[bestKey.pitchClass];
  const keySignature: KeySignature = {
    fifths,
    mode: bestKey.mode,
  };

  return {
    keySignature,
    confidence,
    method: 'pitch-histogram',
    pitchDistribution,
  };
}

/**
 * Calculate Pearson correlation coefficient between two arrays.
 * Returns a value from -1 (inverse correlation) to +1 (perfect correlation).
 */
function pearsonCorrelation(a: number[], b: number[]): number {
  const n = a.length;
  if (n === 0) return 0;

  // Calculate means
  const meanA = a.reduce((sum, v) => sum + v, 0) / n;
  const meanB = b.reduce((sum, v) => sum + v, 0) / n;

  // Calculate correlation components
  let numerator = 0;
  let denomA = 0;
  let denomB = 0;

  for (let i = 0; i < n; i++) {
    const diffA = a[i] - meanA;
    const diffB = b[i] - meanB;
    numerator += diffA * diffB;
    denomA += diffA * diffA;
    denomB += diffB * diffB;
  }

  const denominator = Math.sqrt(denomA * denomB);
  if (denominator === 0) return 0;

  return numerator / denominator;
}

/**
 * Rotate a key profile so that index 0 corresponds to the specified tonic.
 * This aligns the profile with any key starting at the given pitch class.
 */
function rotateProfile(profile: number[], tonic: number): number[] {
  const rotated = new Array(12);
  for (let i = 0; i < 12; i++) {
    // Profile[0] should map to tonic, profile[1] to tonic+1, etc.
    rotated[(tonic + i) % 12] = profile[i];
  }
  return rotated;
}
