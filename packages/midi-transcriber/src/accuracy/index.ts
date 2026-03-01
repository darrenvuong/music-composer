/**
 * Accuracy metrics for MIDI transcription evaluation.
 *
 * Provides precision/recall/F-measure scoring adapted from mir_eval methodology
 * with configurable onset/offset/pitch tolerance for note matching.
 */

export { evaluateNoteAccuracy } from './metrics';
export type { AccuracyResult, EvaluateOptions } from './metrics';

export { matchNotes } from './noteMatching';
export type { NoteEvent, MatchedPair, MatchOptions, MatchResult } from './noteMatching';
