/**
 * Note matching for accuracy evaluation.
 *
 * Implements onset/offset tolerance matching between reference and estimated notes,
 * following mir_eval methodology for note-level transcription evaluation.
 */

/**
 * A note event for accuracy evaluation.
 * Uses seconds for timing (not ticks) for cross-system comparability.
 */
export interface NoteEvent {
  /** MIDI note number (0-127) */
  midi: number;
  /** Note onset time in seconds */
  onsetSec: number;
  /** Note offset time in seconds */
  offsetSec: number;
  /** Optional velocity (0-127) */
  velocity?: number;
}

/**
 * A matched pair of reference and estimated notes.
 */
export interface MatchedPair {
  /** The reference (ground truth) note */
  reference: NoteEvent;
  /** The estimated (transcribed) note */
  estimated: NoteEvent;
  /** Onset time difference in seconds (estimated - reference) */
  onsetDiffSec: number;
  /** Offset time difference in seconds (estimated - reference) */
  offsetDiffSec: number;
}

/**
 * Options for note matching tolerance.
 */
export interface MatchOptions {
  /** Maximum onset time difference in seconds (default: 0.05 = 50ms per mir_eval) */
  onsetToleranceSec?: number;
  /** Maximum offset time difference in seconds (default: max(0.05, 0.2 * ref duration) per mir_eval) */
  offsetToleranceSec?: number;
  /** Maximum pitch difference in semitones (default: 0 = exact match) */
  pitchToleranceSemitones?: number;
}

/**
 * Result of note matching.
 */
export interface MatchResult {
  /** Successfully matched note pairs */
  matched: MatchedPair[];
  /** Reference notes that had no match (false negatives) */
  unmatchedRef: NoteEvent[];
  /** Estimated notes that had no match (false positives) */
  unmatchedEst: NoteEvent[];
}

/**
 * Match reference notes against estimated notes using greedy onset-based matching.
 *
 * Algorithm:
 * 1. Sort both arrays by onset time
 * 2. For each reference note (in onset order), find the closest unmatched estimated
 *    note within onset tolerance that has matching pitch (within pitch tolerance)
 * 3. Each note can only match once (greedy, first-come-first-served)
 *
 * Default tolerances follow mir_eval standard:
 * - Onset: 50ms
 * - Offset: max(50ms, 20% of reference note duration)
 * - Pitch: 0 semitones (exact match)
 *
 * @param reference Ground truth note events
 * @param estimated Transcribed/estimated note events
 * @param options Matching tolerance options
 * @returns Matched pairs plus unmatched notes from both sets
 */
export function matchNotes(
  reference: NoteEvent[],
  estimated: NoteEvent[],
  options?: MatchOptions
): MatchResult {
  const onsetTol = options?.onsetToleranceSec ?? 0.05;
  const offsetTolOverride = options?.offsetToleranceSec;
  const pitchTol = options?.pitchToleranceSemitones ?? 0;

  // Sort copies by onset time
  const refSorted = [...reference].sort((a, b) => a.onsetSec - b.onsetSec);
  const estSorted = [...estimated].sort((a, b) => a.onsetSec - b.onsetSec);

  const matched: MatchedPair[] = [];
  const usedEstIndices = new Set<number>();

  for (const ref of refSorted) {
    let bestIdx = -1;
    let bestOnsetDiff = Infinity;

    for (let i = 0; i < estSorted.length; i++) {
      if (usedEstIndices.has(i)) continue;

      const est = estSorted[i];

      // Check pitch tolerance
      if (Math.abs(ref.midi - est.midi) > pitchTol) continue;

      // Check onset tolerance
      const onsetDiff = Math.abs(ref.onsetSec - est.onsetSec);
      if (onsetDiff > onsetTol) {
        // Optimization: if estimated onset is far past reference, no more matches
        if (est.onsetSec - ref.onsetSec > onsetTol) break;
        continue;
      }

      // Check offset tolerance (mir_eval: max(50ms, 20% of ref duration))
      const refDuration = ref.offsetSec - ref.onsetSec;
      const offsetTol = offsetTolOverride ?? Math.max(0.05, 0.2 * refDuration);
      const offsetDiff = Math.abs(ref.offsetSec - est.offsetSec);
      if (offsetDiff > offsetTol) continue;

      // Pick the closest onset match
      if (onsetDiff < bestOnsetDiff) {
        bestOnsetDiff = onsetDiff;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      const est = estSorted[bestIdx];
      usedEstIndices.add(bestIdx);
      matched.push({
        reference: ref,
        estimated: est,
        onsetDiffSec: est.onsetSec - ref.onsetSec,
        offsetDiffSec: est.offsetSec - ref.offsetSec,
      });
    }
  }

  // Collect unmatched
  const matchedRefSet = new Set(matched.map(m => m.reference));
  const unmatchedRef = refSorted.filter(r => !matchedRefSet.has(r));
  const unmatchedEst = estSorted.filter((_, i) => !usedEstIndices.has(i));

  return { matched, unmatchedRef, unmatchedEst };
}
