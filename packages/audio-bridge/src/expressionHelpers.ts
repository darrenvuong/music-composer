/**
 * Shared expression/dynamics helper functions for audio playback and offline rendering.
 * Pure functions with no side effects — safe to use in both real-time and offline contexts.
 */

import type { PedalEvent, VolumeEvent } from 'types';

/**
 * Check if soft pedal (una corda) is active at a given time.
 * When active, reduces note velocity/gain.
 */
export function isSoftPedalActive(
  noteStartTime: number,
  pedalEvents: PedalEvent[] | undefined,
  tempo: number
): boolean {
  if (!pedalEvents) return false;

  const quarterNoteSecs = 60 / tempo;

  for (const event of pedalEvents) {
    if (event.pedalType !== 'soft') continue;

    const pedalStartSecs = event.startBeat * quarterNoteSecs;
    const pedalEndSecs = event.endBeat * quarterNoteSecs;

    if (noteStartTime >= pedalStartSecs && noteStartTime < pedalEndSecs) {
      return true;
    }
  }

  return false;
}

/**
 * Get the effective volume level at a given time.
 * Combines CC7 (channel volume) and CC11 (expression) into a single multiplier.
 * Both default to 1.0 if no events are present.
 */
export function getVolumeAtTime(
  noteStartTime: number,
  volumeEvents: VolumeEvent[] | undefined,
  tempo: number
): number {
  if (!volumeEvents || volumeEvents.length === 0) return 1.0;

  const quarterNoteSecs = 60 / tempo;

  // Find the most recent volume and expression values before this time
  let volume = 1.0;  // CC7 default
  let expression = 1.0;  // CC11 default

  for (const event of volumeEvents) {
    const eventTimeSecs = event.beat * quarterNoteSecs;

    // Only consider events before or at the note start time
    if (eventTimeSecs > noteStartTime) break;

    if (event.volumeType === 'volume') {
      volume = event.value;
    } else if (event.volumeType === 'expression') {
      expression = event.value;
    }
  }

  // Combine volume and expression (multiplicative)
  return volume * expression;
}
