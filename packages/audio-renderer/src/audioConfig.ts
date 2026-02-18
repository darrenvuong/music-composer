/**
 * Centralized audio tuning constants for the backend (audio-renderer).
 *
 * All audio and musical tuning values live here so they're easy to find
 * and adjust in one place. Never hardcode these values inline.
 *
 * Values marked "must match frontend" are duplicated in
 * packages/audio-bridge/src/audioConfig.ts — keep them in sync.
 */

// --- Reverb (must match frontend) ---
/** Reverb tail length in seconds */
export const REVERB_DECAY = 2.0;
/** Wet/dry mix: 0 = fully dry, 1 = fully wet (15% wet signal = subtle room) */
export const REVERB_WET_MIX = 0.15;

// --- Velocity / Dynamics (must match frontend) ---
/** Default MIDI velocity (0-127) when not specified */
export const DEFAULT_VELOCITY = 80;
/** Default velocity curve applied during MIDI export */
export const DEFAULT_VELOCITY_CURVE = 'square' as const;

// --- Normalization ---
/** Target peak level in dBFS for peak normalization */
export const PEAK_NORMALIZE_TARGET_DB = -1;
