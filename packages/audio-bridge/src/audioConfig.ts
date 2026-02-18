/**
 * Centralized audio tuning constants for the frontend (audio-bridge).
 *
 * All audio and musical tuning values live here so they're easy to find
 * and adjust in one place. Never hardcode these values inline.
 */

// --- Reverb ---
/** Reverb tail length in seconds */
export const REVERB_DECAY = 2.0;
/** Wet/dry mix: 0 = fully dry, 1 = fully wet (15% wet signal = subtle room) */
export const REVERB_WET_MIX = 0.15;

// --- Velocity / Dynamics ---
/** Default MIDI velocity (0-127) when not specified */
export const DEFAULT_VELOCITY = 80;
/** Default velocity for single-note playback (0-1 range) */
export const DEFAULT_PLAYBACK_VELOCITY = 0.7;
/** Gain multiplier when soft pedal (una corda) is active */
export const SOFT_PEDAL_GAIN = 0.7;
/** Gain boost for drum kit (TR-808 samples are quieter than soundfont instruments) */
export const DRUM_KIT_GAIN = 2.0;

// --- Metronome ---
/** Frequency in Hz for accent beat (beat 1) */
export const METRONOME_FREQUENCY_ACCENT = 1000;
/** Frequency in Hz for normal beats */
export const METRONOME_FREQUENCY_NORMAL = 800;
/** Click duration in seconds */
export const METRONOME_DURATION = 0.05;
/** Master metronome volume (0-1) */
export const METRONOME_VOLUME = 0.3;
/** Gain for accent clicks */
export const METRONOME_ACCENT_GAIN = 1.0;
/** Gain for normal (non-accent) clicks */
export const METRONOME_NORMAL_GAIN = 0.7;

// --- Stereo Positioning ---
/** Maximum pan deviation from center (-STEREO_PAN_RANGE to +STEREO_PAN_RANGE) */
export const STEREO_PAN_RANGE = 0.15;
/** MIDI note number for lowest piano key (A0) */
export const PIANO_NOTE_LOW = 21;
/** MIDI note number for highest piano key (C8) */
export const PIANO_NOTE_HIGH = 108;

// --- Scheduling ---
/** How far ahead (seconds) the scheduler looks to queue notes */
export const SCHEDULER_LOOKAHEAD = 0.25;
/** How often (ms) the scheduler loop runs */
export const SCHEDULER_INTERVAL = 15;
/** Allow notes up to this many seconds in the past (Web Audio plays them immediately) */
export const LATE_NOTE_TOLERANCE = 1.0;
/** Small buffer (seconds) added at playback start to avoid missing first notes */
export const STARTUP_BUFFER = 0.01;

// --- CDN / Asset URLs ---
/** Base URL for self-hosted soundfont samples on Cloudflare R2 */
export const R2_SOUNDFONT_URL = 'https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev/soundfonts';
/** Base URL for self-hosted piano samples on Cloudflare R2 */
export const R2_PIANO_URL = 'https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev/splendid-grand-piano';

// --- Stem Export ---
/** Default sample rate for offline audio rendering */
export const STEM_SAMPLE_RATE = 44100;
