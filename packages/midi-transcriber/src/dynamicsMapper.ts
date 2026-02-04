/**
 * Velocity to dynamics mapping for MIDI transcription.
 *
 * Supports two modes:
 * 1. Fixed ranges: Use configured velocity ranges to map directly to dynamics
 * 2. Percentile-based: Analyze velocity distribution and map percentiles
 *    (useful when MIDI uses narrow velocity range)
 */

import type { MIDINote, TranscriptionConfig, DynamicsConfig } from './types';
import { DEFAULT_CONFIG } from './types';
import type { Dynamic } from 'types';

/**
 * A dynamic marking at a specific point in time
 */
export interface DynamicMarking {
  /** Beat position where this dynamic takes effect */
  beat: number;
  /** Dynamic level */
  dynamic: Dynamic;
  /** ID of the note that triggered this marking */
  noteId: string;
}

/**
 * Dynamic levels in order from soft to loud, for calculating "distance" between dynamics.
 */
const DYNAMIC_ORDER: Dynamic[] = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'];

/**
 * Get the index of a dynamic in the ordered list.
 */
function getDynamicIndex(dynamic: Dynamic): number {
  return DYNAMIC_ORDER.indexOf(dynamic);
}

/**
 * Map MIDI velocities to dynamic markings.
 * Only creates markings where dynamics change significantly or after a minimum gap.
 *
 * This prevents cluttered notation from MIDI files where velocity varies
 * subtly note-to-note (natural performance variation).
 *
 * @param notes - Array of MIDI notes to process
 * @param ppq - Pulses per quarter note (ticks per beat) for beat calculation
 * @param config - Transcription configuration (uses DEFAULT_CONFIG if not provided)
 * @returns Array of dynamic markings at meaningful points
 */
export function mapVelocityToDynamics(
  notes: MIDINote[],
  ppq: number = 480,
  config: TranscriptionConfig = DEFAULT_CONFIG
): DynamicMarking[] {
  if (notes.length === 0) return [];

  // Configuration for sparse dynamics
  const MIN_BEATS_BETWEEN_MARKINGS = 4; // At least 4 beats (1 measure in 4/4) between markings
  const SIGNIFICANT_CHANGE_LEVELS = 2;   // Jump of 2+ levels (e.g., p to f) always shown

  // Sort notes by time
  const sorted = [...notes].sort((a, b) => a.time - b.time);

  // Analyze velocity distribution
  const velocities = sorted.map((n) => Math.round(n.velocity * 127));
  const minVel = Math.min(...velocities);
  const maxVel = Math.max(...velocities);
  const range = maxVel - minVel;

  // Use percentile mapping if range is narrow (< 50) and config allows
  const usePercentiles = config.dynamics.usePercentiles && range < 50;

  const markings: DynamicMarking[] = [];
  let lastDynamic: Dynamic | null = null;
  let lastMarkingBeat: number = -Infinity;

  for (const note of sorted) {
    const velocity = Math.round(note.velocity * 127);
    const dynamic = usePercentiles
      ? mapByPercentile(velocity, velocities)
      : mapByFixedRange(velocity, config.dynamics.ranges);

    const currentBeat = note.ticks / ppq;
    const beatsSinceLastMarking = currentBeat - lastMarkingBeat;

    // Calculate how "significant" this change is (number of levels jumped)
    const levelChange = lastDynamic
      ? Math.abs(getDynamicIndex(dynamic) - getDynamicIndex(lastDynamic))
      : SIGNIFICANT_CHANGE_LEVELS; // First note always gets a marking

    // Only add marking if:
    // 1. Dynamic is different from last marked dynamic, AND
    // 2. Either enough beats have passed OR it's a significant change
    const isDifferent = dynamic !== lastDynamic;
    const enoughTimeElapsed = beatsSinceLastMarking >= MIN_BEATS_BETWEEN_MARKINGS;
    const isSignificantChange = levelChange >= SIGNIFICANT_CHANGE_LEVELS;

    if (isDifferent && (enoughTimeElapsed || isSignificantChange)) {
      markings.push({
        beat: currentBeat,
        dynamic,
        noteId: note.id,
      });
      lastDynamic = dynamic;
      lastMarkingBeat = currentBeat;
    }
  }

  return markings;
}

/**
 * Map velocity to dynamic using fixed ranges.
 */
function mapByFixedRange(
  velocity: number,
  ranges: DynamicsConfig['ranges']
): Dynamic {
  // Check each range in order from soft to loud
  const dynamicOrder: Dynamic[] = [
    'ppp',
    'pp',
    'p',
    'mp',
    'mf',
    'f',
    'ff',
    'fff',
  ];

  for (const dynamic of dynamicOrder) {
    const [min, max] = ranges[dynamic];
    if (velocity >= min && velocity <= max) {
      return dynamic;
    }
  }

  // Fallback: clamp to extremes or default to mf
  if (velocity < ranges.ppp[0]) return 'ppp';
  if (velocity > ranges.fff[1]) return 'fff';
  return 'mf';
}

/**
 * Map velocity to dynamic using percentile distribution.
 * This spreads the dynamic range evenly across the actual velocity range used.
 */
function mapByPercentile(velocity: number, allVelocities: number[]): Dynamic {
  // Sort velocities to calculate percentile
  const sorted = [...allVelocities].sort((a, b) => a - b);
  const index = sorted.filter((v) => v <= velocity).length;
  const percentile = (index / sorted.length) * 100;

  // Map percentile to dynamic
  if (percentile <= 5) return 'ppp';
  if (percentile <= 15) return 'pp';
  if (percentile <= 30) return 'p';
  if (percentile <= 45) return 'mp';
  if (percentile <= 60) return 'mf';
  if (percentile <= 75) return 'f';
  if (percentile <= 90) return 'ff';
  return 'fff';
}

/**
 * Velocity distribution statistics for debugging/display.
 */
export interface VelocityStats {
  /** Minimum velocity (0-127) */
  min: number;
  /** Maximum velocity (0-127) */
  max: number;
  /** Mean velocity (0-127) */
  mean: number;
  /** Velocity range (max - min) */
  range: number;
  /** Whether percentile-based mapping is recommended */
  suggestPercentiles: boolean;
}

/**
 * Get velocity statistics for debugging/display.
 *
 * @param notes - Array of MIDI notes to analyze
 * @returns Statistics about velocity distribution
 */
export function analyzeVelocityDistribution(notes: MIDINote[]): VelocityStats {
  if (notes.length === 0) {
    return { min: 0, max: 0, mean: 0, range: 0, suggestPercentiles: false };
  }

  const velocities = notes.map((n) => Math.round(n.velocity * 127));
  const min = Math.min(...velocities);
  const max = Math.max(...velocities);
  const mean = velocities.reduce((a, b) => a + b, 0) / velocities.length;
  const range = max - min;

  return {
    min,
    max,
    mean: Math.round(mean),
    range,
    suggestPercentiles: range < 50,
  };
}
