/**
 * Native implementation of note player (iOS/Android).
 * This is a placeholder - full implementation coming in Phase 5.
 *
 * On web, Metro automatically uses notePlayer.web.ts instead.
 */

import type { Pitch, Duration, PedalEvent } from 'types';

let isInitialized = false;

/**
 * Convert Pitch to note string for logging.
 */
function pitchToNote(pitch: Pitch): string {
  let note = pitch.step;
  if (pitch.alter === 1) note += '#';
  else if (pitch.alter === 2) note += '##';
  else if (pitch.alter === -1) note += 'b';
  else if (pitch.alter === -2) note += 'bb';
  return `${note}${pitch.octave}`;
}

/**
 * Convert Duration to seconds based on tempo.
 */
function durationToSeconds(duration: Duration, tempo: number = 120): number {
  const quarterNoteSecs = 60 / tempo;
  const wholeNoteSecs = quarterNoteSecs * 4;
  return (duration.numerator / duration.denominator) * wholeNoteSecs;
}

/**
 * Initialize audio (placeholder for native).
 */
export async function initAudio(): Promise<void> {
  if (isInitialized) return;

  isInitialized = true;
  console.log('[audio-bridge] Native audio placeholder initialized');
  console.log('[audio-bridge] Note: Native audio playback will be added in Phase 5');
}

/**
 * Check if audio is initialized.
 */
export function isAudioInitialized(): boolean {
  return isInitialized;
}

/**
 * Play a single note (placeholder - logs only).
 */
export function playNote(
  pitch: Pitch,
  duration: Duration,
  options: { tempo?: number; velocity?: number } = {}
): void {
  const { tempo = 120 } = options;
  const note = pitchToNote(pitch);
  const durationSecs = durationToSeconds(duration, tempo);

  console.log(`[audio-bridge] [Native] Would play: ${note} for ${durationSecs.toFixed(2)}s`);
  console.log('[audio-bridge] Native audio will be implemented in Phase 5');
}

/**
 * Play multiple notes simultaneously (placeholder).
 */
export function playChord(
  pitches: Pitch[],
  duration: Duration,
  options: { tempo?: number } = {}
): void {
  pitches.forEach(pitch => playNote(pitch, duration, options));
}

/**
 * Stop all notes (placeholder).
 */
export function stopAllNotes(): void {
  console.log('[audio-bridge] stopAllNotes (native placeholder)');
}

/**
 * Check if composition is currently playing.
 */
export function isPlaybackActive(): boolean {
  return false;
}

/**
 * Stop composition playback.
 */
export function stopPlayback(): void {
  console.log('[audio-bridge] stopPlayback (native placeholder)');
}

/**
 * Scheduled note for composition playback.
 */
export interface ScheduledNote {
  pitch: Pitch;
  duration: Duration;
  startTime: number;
  id?: string;
  velocity?: number; // MIDI velocity 0-127
  /** Optional precise duration in seconds (overrides Duration-based calculation) */
  durationSeconds?: number;
}

/**
 * Play a composition (placeholder for native).
 */
export async function playComposition(
  notes: ScheduledNote[],
  options: {
    tempo?: number;
    pedalEvents?: PedalEvent[];
    onComplete?: () => void;
    onNoteStart?: (noteId: string | undefined, index: number) => void;
  } = {}
): Promise<void> {
  console.log(`[audio-bridge] [Native] Would play ${notes.length} notes`);
  console.log('[audio-bridge] Native composition playback will be implemented in Phase 5');

  // Call onComplete immediately for placeholder
  if (options.onComplete) {
    options.onComplete();
  }
}
