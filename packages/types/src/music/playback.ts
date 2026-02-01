import type { Pitch, Duration } from './index';

/**
 * Scheduled note for composition playback.
 * Used by audio systems to play notes at specific times.
 */
export interface ScheduledNote {
  pitch: Pitch;
  duration: Duration;
  startTime: number;
  id?: string;
  velocity?: number; // MIDI velocity 0-127
  /** Optional precise duration in seconds (overrides Duration-based calculation) */
  durationSeconds?: number;
  /** Track ID this note belongs to (for multi-track playback) */
  trackId?: string;
}
