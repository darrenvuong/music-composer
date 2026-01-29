/**
 * Tuplet detection from MIDI note timing patterns.
 *
 * Detects triplets, quintuplets, and other common tuplet patterns
 * by analyzing note timing and comparing against expected patterns.
 */

import type { MIDINote, TranscriptionConfig } from './types';
import { DEFAULT_CONFIG } from './types';
import type { TupletRatio } from 'types';

export interface TupletInfo {
  /** IDs of notes forming the tuplet */
  noteIds: string[];
  /** Tuplet ratio (e.g., {actual: 3, normal: 2} for triplet) */
  ratio: TupletRatio;
  /** Confidence based on timing accuracy (1.0 = perfect timing) */
  confidence: number;
  /** Start tick of the tuplet group */
  startTicks: number;
  /** Total duration in ticks */
  durationTicks: number;
}

// Common tuplet ratios to check
const TUPLET_RATIOS: TupletRatio[] = [
  { actual: 3, normal: 2 }, // Triplet (most common)
  { actual: 5, normal: 4 }, // Quintuplet
  { actual: 6, normal: 4 }, // Sextuplet
  { actual: 7, normal: 4 }, // Septuplet
  { actual: 2, normal: 3 }, // Duplet (in compound time)
];

/**
 * Detect tuplets from MIDI note timing patterns.
 *
 * Algorithm:
 * 1. Group consecutive notes by their start times
 * 2. For each potential group size (3, 5, 6, 7, etc.):
 *    - Calculate expected duration for each tuplet type
 *    - Check if actual durations match expected within tolerance
 * 3. Return groups that match tuplet patterns with confidence scores
 *
 * @param notes - Array of MIDI notes
 * @param ppq - Pulses (ticks) per quarter note from MIDI header
 * @param config - Transcription configuration
 */
export function detectTuplets(
  notes: MIDINote[],
  ppq: number,
  config: TranscriptionConfig = DEFAULT_CONFIG
): TupletInfo[] {
  if (notes.length < 2) return [];

  const { quantizationGrid, toleranceTicks } = config.tupletDetection;
  const tuplets: TupletInfo[] = [];

  // Sort notes by start time
  const sorted = [...notes].sort((a, b) => a.ticks - b.ticks);

  // Grid size in ticks (e.g., 16th note)
  const gridTicks = (ppq * 4) / quantizationGrid;

  // Sliding window for tuplet detection
  const usedNoteIds = new Set<string>();

  for (let i = 0; i < sorted.length; i++) {
    // Skip notes already part of a tuplet
    if (usedNoteIds.has(sorted[i].id)) continue;

    // Try each tuplet type
    for (const ratio of TUPLET_RATIOS) {
      const groupSize = ratio.actual;

      // Need enough notes remaining
      if (i + groupSize > sorted.length) continue;

      // Get candidate group
      const group = sorted.slice(i, i + groupSize);

      // Check if any notes in group are already used
      if (group.some((n) => usedNoteIds.has(n.id))) continue;

      // Check if group forms a tuplet
      const result = checkTupletPattern(
        group,
        ratio,
        gridTicks,
        toleranceTicks,
        ppq
      );

      if (result) {
        tuplets.push(result);
        group.forEach((n) => usedNoteIds.add(n.id));
        break; // Found a tuplet for this starting position
      }
    }
  }

  return tuplets;
}

function checkTupletPattern(
  notes: MIDINote[],
  ratio: TupletRatio,
  gridTicks: number,
  toleranceTicks: number,
  _ppq: number
): TupletInfo | null {
  const { actual, normal } = ratio;

  // Calculate expected total duration for this tuplet type
  // A triplet of 8th notes spans 2 8th notes = 1 quarter note = ppq ticks
  // Actual notes played = actual, space of normal notes
  const expectedTotalDuration = gridTicks * normal;

  // Calculate actual total duration from first note start to last note end
  const startTicks = notes[0].ticks;
  const lastNote = notes[notes.length - 1];
  const endTicks = lastNote.ticks + lastNote.durationTicks;
  const actualTotalDuration = endTicks - startTicks;

  // Check if total duration matches expected (within tolerance)
  const durationDiff = Math.abs(actualTotalDuration - expectedTotalDuration);
  if (durationDiff > toleranceTicks * actual) {
    return null;
  }

  // Check if notes are evenly spaced (each note has similar duration)
  const expectedNoteDuration = expectedTotalDuration / actual;
  let maxSpacingError = 0;

  for (let i = 0; i < notes.length; i++) {
    // Check actual duration of each note
    const noteDuration = notes[i].durationTicks;
    const spacingError = Math.abs(noteDuration - expectedNoteDuration);
    maxSpacingError = Math.max(maxSpacingError, spacingError);

    // Also check inter-note spacing (start times)
    if (i > 0) {
      const expectedStart = notes[0].ticks + i * expectedNoteDuration;
      const actualStart = notes[i].ticks;
      const startError = Math.abs(actualStart - expectedStart);
      maxSpacingError = Math.max(maxSpacingError, startError);
    }
  }

  // If spacing error is too large, not a tuplet
  if (maxSpacingError > toleranceTicks * 2) {
    return null;
  }

  // Calculate confidence based on how close timing is to ideal
  const totalError = durationDiff + maxSpacingError;
  const maxAllowedError = toleranceTicks * actual * 2;
  const confidence = Math.max(0, 1 - totalError / maxAllowedError);

  // Require minimum confidence
  if (confidence < 0.5) {
    return null;
  }

  return {
    noteIds: notes.map((n) => n.id),
    ratio,
    confidence,
    startTicks,
    durationTicks: Math.round(expectedTotalDuration),
  };
}

/**
 * Check if a specific group of notes could form a triplet.
 * Useful for verification without running full detection.
 */
export function couldBeTriplet(
  notes: MIDINote[],
  ppq: number,
  toleranceTicks: number = 10
): boolean {
  if (notes.length !== 3) return false;

  const gridTicks = ppq / 2; // 8th note grid for triplets
  const result = checkTupletPattern(
    notes,
    { actual: 3, normal: 2 },
    gridTicks,
    toleranceTicks,
    ppq
  );

  return result !== null;
}

/**
 * Get tuplet detection statistics for debugging.
 */
export function analyzeTupletCandidates(
  notes: MIDINote[],
  ppq: number,
  config: TranscriptionConfig = DEFAULT_CONFIG
): {
  totalNotes: number;
  potentialGroups: number;
  detectedTuplets: number;
  tupletsByRatio: Record<string, number>;
} {
  const tuplets = detectTuplets(notes, ppq, config);

  const tupletsByRatio: Record<string, number> = {};
  for (const t of tuplets) {
    const key = `${t.ratio.actual}:${t.ratio.normal}`;
    tupletsByRatio[key] = (tupletsByRatio[key] || 0) + 1;
  }

  return {
    totalNotes: notes.length,
    potentialGroups: Math.floor(notes.length / 3), // Conservative estimate
    detectedTuplets: tuplets.length,
    tupletsByRatio,
  };
}
