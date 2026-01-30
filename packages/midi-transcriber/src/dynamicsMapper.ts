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
 * Map MIDI velocities to dynamic markings.
 * Only creates markings where dynamics change.
 *
 * @param notes - Array of MIDI notes to process
 * @param ppq - Pulses per quarter note (ticks per beat) for beat calculation
 * @param config - Transcription configuration (uses DEFAULT_CONFIG if not provided)
 * @returns Array of dynamic markings at points where dynamics change
 */
export function mapVelocityToDynamics(
  notes: MIDINote[],
  ppq: number = 480,
  config: TranscriptionConfig = DEFAULT_CONFIG
): DynamicMarking[] {
  if (notes.length === 0) return [];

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

  for (const note of sorted) {
    const velocity = Math.round(note.velocity * 127);
    const dynamic = usePercentiles
      ? mapByPercentile(velocity, velocities)
      : mapByFixedRange(velocity, config.dynamics.ranges);

    // Only add marking when dynamic changes
    if (dynamic !== lastDynamic) {
      markings.push({
        beat: note.ticks / ppq,  // Use ticks/ppq for beats, not time (seconds)
        dynamic,
        noteId: note.id,
      });
      lastDynamic = dynamic;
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
