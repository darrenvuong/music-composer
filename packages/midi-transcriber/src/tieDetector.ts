import type { MIDINote, TranscriptionConfig } from './types';
import { DEFAULT_CONFIG } from './types';

export interface TieInfo {
  /** ID of the first note (receives tieStart) */
  startNoteId: string;
  /** ID of the second note (receives tieEnd) */
  endNoteId: string;
  /** Confidence based on gap size (1.0 = no gap, lower for gaps) */
  confidence: number;
  /** Gap in ticks between notes (0 = perfect tie, >0 = small gap) */
  gapTicks: number;
}

/**
 * Detect potential ties between same-pitch consecutive notes.
 *
 * A tie is detected when:
 * 1. Two notes have the same MIDI pitch
 * 2. The second note starts within maxGapTicks of the first note ending
 * 3. requireSamePitch is true (always for standard ties)
 *
 * Gap tolerance handles MIDI timing imprecision and DAW note separation.
 */
export function detectTies(
  notes: MIDINote[],
  config: TranscriptionConfig = DEFAULT_CONFIG
): TieInfo[] {
  if (notes.length < 2) return [];

  const { maxGapTicks, requireSamePitch } = config.tieDetection;
  const ties: TieInfo[] = [];

  // Sort by start time, then by pitch for consistent ordering
  const sorted = [...notes].sort((a, b) => {
    if (a.ticks !== b.ticks) return a.ticks - b.ticks;
    return a.midi - b.midi;
  });

  // Track which notes have been used as tie ends to avoid chains
  const usedAsEnd = new Set<string>();

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    const endTick = current.ticks + current.durationTicks;

    // Look for candidates in subsequent notes
    for (let j = i + 1; j < sorted.length; j++) {
      const candidate = sorted[j];

      // Skip if candidate has already been used as a tie end
      if (usedAsEnd.has(candidate.id)) continue;

      // Check if candidate starts after our search window
      if (candidate.ticks > endTick + maxGapTicks) {
        break; // No more candidates possible for this note
      }

      // Check same pitch requirement
      if (requireSamePitch && current.midi !== candidate.midi) {
        continue;
      }

      // Calculate gap
      const gap = candidate.ticks - endTick;

      // Only consider notes that start at or after current ends
      // Overlapping notes are not ties
      if (gap < 0) continue;

      // Found a tie candidate
      if (gap <= maxGapTicks) {
        // Confidence decreases with larger gaps
        // 0 gap = 1.0, maxGapTicks = 0.7
        const confidence = gap === 0 ? 1.0 : 1.0 - (gap / maxGapTicks) * 0.3;

        ties.push({
          startNoteId: current.id,
          endNoteId: candidate.id,
          confidence,
          gapTicks: gap,
        });

        usedAsEnd.add(candidate.id);
        break; // Only one tie per starting note
      }
    }
  }

  return ties;
}

/**
 * Check if two specific notes could form a tie.
 * Useful for verification without running full detection.
 */
export function couldBeTied(
  noteA: MIDINote,
  noteB: MIDINote,
  maxGapTicks: number = 10
): boolean {
  // Must be same pitch
  if (noteA.midi !== noteB.midi) return false;

  // Note B must start at or after note A ends
  const endA = noteA.ticks + noteA.durationTicks;
  const gap = noteB.ticks - endA;

  // Gap must be non-negative and within tolerance
  return gap >= 0 && gap <= maxGapTicks;
}

/**
 * Get tie statistics for debugging.
 */
export function analyzeTieCandidates(
  notes: MIDINote[],
  config: TranscriptionConfig = DEFAULT_CONFIG
): {
  totalPairs: number;
  samePitchPairs: number;
  withinGapPairs: number;
  detectedTies: number;
} {
  const ties = detectTies(notes, config);
  const sorted = [...notes].sort((a, b) => a.ticks - b.ticks);

  let samePitchPairs = 0;
  let withinGapPairs = 0;

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (sorted[i].midi === sorted[j].midi) {
        samePitchPairs++;
        const endI = sorted[i].ticks + sorted[i].durationTicks;
        const gap = sorted[j].ticks - endI;
        if (gap >= 0 && gap <= config.tieDetection.maxGapTicks) {
          withinGapPairs++;
        }
      }
    }
  }

  return {
    totalPairs: (sorted.length * (sorted.length - 1)) / 2,
    samePitchPairs,
    withinGapPairs,
    detectedTies: ties.length,
  };
}
