/**
 * Accuracy metrics for MIDI transcription evaluation.
 *
 * Computes precision, recall, and F-measure scores adapted from the
 * mir_eval methodology for note-level transcription accuracy.
 */

import { matchNotes, type MatchedPair, type NoteEvent, type MatchOptions } from './noteMatching';

/**
 * Result of accuracy evaluation.
 */
export interface AccuracyResult {
  /** Precision: matched / (matched + falsePositives). Range 0-1. */
  precision: number;
  /** Recall: matched / (matched + falseNegatives). Range 0-1. */
  recall: number;
  /** F-measure: harmonic mean of precision and recall. Range 0-1. */
  fMeasure: number;
  /** Number of correctly matched notes */
  matched: number;
  /** Number of estimated notes without reference match (extra notes) */
  falsePositives: number;
  /** Number of reference notes without estimated match (missed notes) */
  falseNegatives: number;
  /** Optional detailed match pairs (when includeDetails=true) */
  details?: MatchedPair[];
}

/**
 * Options for accuracy evaluation, extends MatchOptions with detail flag.
 */
export interface EvaluateOptions extends MatchOptions {
  /** Include per-note match details in result (default: false) */
  includeDetails?: boolean;
}

/**
 * Evaluate note-level transcription accuracy.
 *
 * Computes precision, recall, and F-measure by matching reference notes
 * against estimated notes using configurable onset/offset/pitch tolerance.
 *
 * Edge cases:
 * - Empty reference + empty estimated = perfect score (1.0 across the board)
 * - Empty reference + non-empty estimated = precision 0
 * - Non-empty reference + empty estimated = recall 0
 * - F-measure handles 0/0 by returning 0
 *
 * @param reference Ground truth note events
 * @param estimated Transcribed/estimated note events
 * @param options Match tolerance and detail options
 * @returns AccuracyResult with precision, recall, F-measure, and counts
 */
export function evaluateNoteAccuracy(
  reference: NoteEvent[],
  estimated: NoteEvent[],
  options?: EvaluateOptions
): AccuracyResult {
  // Edge case: both empty = perfect score
  if (reference.length === 0 && estimated.length === 0) {
    return {
      precision: 1,
      recall: 1,
      fMeasure: 1,
      matched: 0,
      falsePositives: 0,
      falseNegatives: 0,
      details: options?.includeDetails ? [] : undefined,
    };
  }

  const { matched, unmatchedRef, unmatchedEst } = matchNotes(reference, estimated, options);

  const matchedCount = matched.length;
  const falsePositives = unmatchedEst.length;
  const falseNegatives = unmatchedRef.length;

  // Precision = matched / (matched + false positives)
  const precision = (matchedCount + falsePositives) > 0
    ? matchedCount / (matchedCount + falsePositives)
    : 0;

  // Recall = matched / (matched + false negatives)
  const recall = (matchedCount + falseNegatives) > 0
    ? matchedCount / (matchedCount + falseNegatives)
    : 0;

  // F-measure = harmonic mean of precision and recall
  const fMeasure = (precision + recall) > 0
    ? (2 * precision * recall) / (precision + recall)
    : 0;

  return {
    precision,
    recall,
    fMeasure,
    matched: matchedCount,
    falsePositives,
    falseNegatives,
    details: options?.includeDetails ? matched : undefined,
  };
}
