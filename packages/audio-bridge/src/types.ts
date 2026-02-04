/**
 * Audio Bridge Type Definitions
 *
 * Types for sound effects and related audio playback functionality.
 */

/**
 * Options for loading a sound effect.
 */
export interface SoundEffectLoadOptions {
  /** Whether the sound should loop (default: false) */
  loop?: boolean;
  /** Initial volume 0-1 (default: 1) */
  volume?: number;
}

/**
 * Options for playing a sound effect.
 */
export interface SoundEffectPlayOptions {
  /** Volume 0-1 (default: uses loaded volume) */
  volume?: number;
  /** Duration in seconds */
  duration?: number;
}
