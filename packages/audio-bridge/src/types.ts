/**
 * Audio Bridge Type Definitions
 *
 * Types for sound effects and related audio playback functionality.
 */

import type { Howl } from 'howler';

/**
 * A loaded sound effect with its Howl instance.
 */
export interface SoundEffect {
  /** The Howler.js instance */
  howl: Howl;
  /** Whether the sound has finished loading */
  isLoaded: boolean;
  /** Whether this effect should loop */
  loop: boolean;
}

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
  /** Fade in duration in milliseconds (default: 0) */
  fadeIn?: number;
}
