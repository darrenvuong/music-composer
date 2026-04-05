/**
 * Centralized audio tuning constants for the backend (audio-renderer).
 *
 * All audio and musical tuning values live here so they're easy to find
 * and adjust in one place. Never hardcode these values inline.
 */

// --- Reverb ---
/** Reverb tail length in seconds */
export const REVERB_DECAY = 2.0;
/** Wet/dry mix: 0 = fully dry, 1 = fully wet (15% wet signal = subtle room) */
export const REVERB_WET_MIX = 0.15;
/** Seed for deterministic impulse response generation (same seed = identical reverb) */
export const REVERB_IR_SEED = 42;

// --- Stereo Positioning (must match frontend audioConfig.ts) ---
/** Maximum pan deviation from center */
export const STEREO_PAN_RANGE = 0.15;
/** MIDI note number for lowest piano key (A0) */
export const PIANO_NOTE_LOW = 21;
/** MIDI note number for highest piano key (C8) */
export const PIANO_NOTE_HIGH = 108;

// --- Post-Render Gain Envelopes ---
/** Gain multiplier when soft pedal (una corda) is active — squared for backend (0.7^2 = 0.49) */
export const BACKEND_SOFT_PEDAL_GAIN = 0.7;
/** Exponent applied to combined CC7*CC11 volume (1 = linear, matching frontend's direct multiplier) */
export const VOLUME_EXPRESSION_CURVE_POWER = 1;
/** Number of interpolation steps for hairpin (crescendo/diminuendo) ramps */
export const HAIRPIN_INTERPOLATION_STEPS = 15;
/** Minimum gain level for crescendo start / diminuendo end (0-1) */
export const HAIRPIN_CRESCENDO_MIN = 0.3;
/** Maximum gain level for crescendo end / diminuendo start (0-1) */
export const HAIRPIN_CRESCENDO_MAX = 1.0;

// --- Velocity / Dynamics ---
/** Default MIDI velocity (0-127) when not specified — matches frontend's DEFAULT_PLAYBACK_VELOCITY (0.7 * 127 ≈ 89) */
export const DEFAULT_VELOCITY = 89;
/** Default velocity curve applied during MIDI export */
export const DEFAULT_VELOCITY_CURVE = 'square' as const;

// --- Release Tail ---
/** Extra seconds appended to MIDI for instrument release/decay tails (used with sfizz --use-eot) */
export const RELEASE_TAIL_SECONDS = 5;

// --- Normalization ---
/** Target peak level in dBFS for peak normalization (used as true peak limit in LUFS mode). Max 0 for ffmpeg 4.x compat. */
export const PEAK_NORMALIZE_TARGET_DB = 0;
/** Target integrated loudness in LUFS. -9 matches frontend playback loudness. */
export const LUFS_TARGET = -9;

// --- Final Loudness ---
/** Linear gain multiplier applied after LUFS normalization to match frontend loudness.
 *  1.1 dB boost ≈ 1.134x. Tuned via auto-tune to minimize clipping while preserving loudness. */
export const FINAL_LOUDNESS_BOOST = 1.134;

// --- High Shelf EQ ---
/** High shelf boost/cut in dB applied to final mix. 0 = no effect. Positive = brighter. */
export const HIGH_SHELF_GAIN_DB = 4.5;
/** High shelf frequency in Hz (everything above this is boosted/cut) */
export const HIGH_SHELF_FREQUENCY = 4000;

// --- Per-Instrument Backend Gain Normalization ---
/**
 * Backend per-instrument gain multipliers for sfizz rendering.
 * All instruments normalize to Salamander piano level.
 *
 * Calibrated via scripts/calibrate-backend-gains.ts — renders each instrument
 * with sfizz, measures onset LUFS (first 1s) to capture attack-phase balance.
 * gain = 10^((pianoLUFS - instrumentLUFS) / 20).
 *
 * Keys are frontend instrument IDs (same as SOUNDFONT_MAP keys).
 */
export const BACKEND_INSTRUMENT_GAIN: Record<string, number> = {
  // GM 0-7: Piano
  'piano': 1.00,
  'bright-piano': 1.57,
  'electric-grand-piano': 1.27,
  'honky-tonk-piano': 1.20,
  'electric-piano-1': 0.49,
  'electric-piano-2': 0.99,
  'harpsichord': 1.88,
  'clavinet': 0.24,
  // GM 8-15: Chromatic Percussion
  'celesta': 0.64,
  'glockenspiel': 4.16,
  'music-box': 0.24,
  'vibraphone': 0.96,
  'marimba': 1.61,
  'xylophone': 3.06,
  'tubular-bells': 1.03,
  'dulcimer': 0.24,
  // GM 16-23: Organ
  'drawbar-organ': 2.31,
  'percussive-organ': 0.24,
  'rock-organ': 0.24,
  'pipe-organ': 0.51,
  'reed-organ': 0.24,
  'accordion': 0.42,
  'harmonica': 0.24,
  'tango-accordion': 0.42,
  // GM 24-31: Guitar
  'acoustic-guitar-nylon': 1.31,
  'acoustic-guitar-steel': 2.26,
  'electric-guitar-jazz': 0.68,
  'electric-guitar-clean': 0.85,
  'electric-guitar-muted': 0.91,
  'overdriven-guitar': 0.72,
  'distortion-guitar': 0.41,
  'guitar-harmonics': 0.24,
  // GM 32-39: Bass
  'acoustic-bass': 3.80,
  'electric-bass': 0.76,
  'electric-bass-pick': 0.24,
  'fretless-bass': 0.24,
  'slap-bass-1': 0.24,
  'slap-bass-2': 0.24,
  'synth-bass-1': 0.58,
  'synth-bass-2': 0.65,
  // GM 40-47: Strings
  'violin': 0.41,
  'viola': 0.58,
  'cello': 0.47,
  'contrabass': 0.31,
  'tremolo-strings': 0.44,
  'pizzicato-strings': 0.90,
  'harp': 1.07,
  'timpani': 1.66,
  // GM 48-55: Ensemble
  'string-ensemble-1': 0.76,
  'string-ensemble-2': 0.64,
  'synth-strings-1': 0.54,
  'synth-strings-2': 0.66,
  'choir-aahs': 0.61,
  'voice-oohs': 0.24,
  'synth-choir': 0.49,
  'orchestra-hit': 0.24,
  // GM 56-63: Brass
  'trumpet': 0.46,
  'trombone': 0.60,
  'tuba': 0.34,
  'muted-trumpet': 0.46,
  'french-horn': 0.50,
  'brass-section': 0.54,
  'synth-brass-1': 0.39,
  'synth-brass-2': 0.47,
  // GM 64-71: Reed
  'soprano-sax': 1.03,
  'alto-saxophone': 0.41,
  'tenor-saxophone': 0.63,
  'baritone-sax': 0.60,
  'oboe': 0.70,
  'english-horn': 0.51,
  'bassoon': 0.39,
  'clarinet': 2.32,
  // GM 72-79: Pipe
  'piccolo': 0.44,
  'flute': 0.58,
  'recorder': 0.97,
  'pan-flute': 0.24,
  'blown-bottle': 0.24,
  'shakuhachi': 0.24,
  'whistle': 0.24,
  'ocarina': 0.27,
  // GM 80-87: Synth Lead
  'lead-square': 0.37,
  'lead-sawtooth': 0.24,
  'lead-calliope': 0.31,
  'lead-chiff': 0.24,
  'lead-charang': 0.24,
  'lead-voice': 0.24,
  'lead-fifths': 0.58,
  'lead-bass-lead': 0.52,
  // GM 88-95: Synth Pad
  'pad-new-age': 0.55,
  'pad-warm': 0.24,
  'pad-polysynth': 0.24,
  'pad-choir': 0.49,
  'pad-bowed': 0.69,
  'pad-metallic': 0.24,
  'pad-halo': 0.24,
  'pad-sweep': 0.44,
  // GM 96-103: Synth Effects
  'fx-rain': 0.24,
  'fx-soundtrack': 0.60,
  'fx-crystal': 0.27,
  'fx-atmosphere': 0.24,
  'fx-brightness': 0.24,
  'fx-goblins': 0.95,
  'fx-echoes': 0.24,
  'fx-sci-fi': 0.50,
  // GM 104-111: Ethnic
  'sitar': 1.93,
  'banjo': 0.24,
  'shamisen': 0.24,
  'koto': 0.24,
  'kalimba': 0.24,
  'bagpipe': 0.67,
  'fiddle': 0.41,
  'shanai': 0.76,
  // GM 112-119: Percussive
  'tinkle-bell': 0.24,
  'agogo': 0.24,
  'steel-drums': 0.58,
  'woodblock': 0.24,
  'taiko-drum': 0.24,
  'melodic-tom': 0.24,
  'synth-drum': 1.17,
  'reverse-cymbal': 0.24,
  // GM 120-127: Sound Effects
  'guitar-fret-noise': 0.24,
  'breath-noise': 0.24,
  'seashore': 0.24,
  'bird-tweet': 0.24,
  'telephone-ring': 0.24,
  'helicopter': 0.24,
  'applause': 0.24,
  'gunshot': 0.24,
  // Non-GM
  'drum-kit': 2.83,
};

/**
 * Look up the backend gain multiplier for an instrument.
 * Returns 1.0 for unknown instruments.
 *
 * Calibrated via scripts/calibrate-backend-gains.ts — renders each instrument
 * with sfizz, measures onset LUFS (first 1s) to capture attack-phase balance.
 * gain = 10^((pianoLUFS - instrumentLUFS) / 20).
 *
 * Values are applied directly (no compression) so each instrument matches
 * Salamander piano level as calibrated.
 */
export function getBackendInstrumentGain(instrumentId: string): number {
  return BACKEND_INSTRUMENT_GAIN[instrumentId] ?? 1.0;
}
