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

// --- Velocity / Dynamics ---
/** Default MIDI velocity (0-127) when not specified */
export const DEFAULT_VELOCITY = 80;
/** Default velocity curve applied during MIDI export */
export const DEFAULT_VELOCITY_CURVE = 'square' as const;

// --- Release Tail ---
/** Extra seconds appended to MIDI for instrument release/decay tails (used with sfizz --use-eot) */
export const RELEASE_TAIL_SECONDS = 5;

// --- Normalization ---
/** Target peak level in dBFS for peak normalization */
export const PEAK_NORMALIZE_TARGET_DB = -1;

// --- Per-Instrument Backend Gain Normalization ---
/**
 * Backend per-instrument gain multipliers for sfizz rendering.
 * All instruments normalize to Salamander piano level.
 *
 * Calibrated via scripts/calibrate-backend-gains.ts — renders each instrument
 * with sfizz, measures integrated LUFS, computes gain = 10^((pianoLUFS - instrumentLUFS) / 20).
 * Discord GM instruments at -20.4 LUFS get gain ~0.19 (14.4 dB louder than piano).
 *
 * Keys are frontend instrument IDs (same as SOUNDFONT_MAP keys).
 */
export const BACKEND_INSTRUMENT_GAIN: Record<string, number> = {
  // GM 0-7: Piano
  'piano': 1.00,
  'bright-piano': 2.85,
  'electric-grand-piano': 1.43,
  'honky-tonk-piano': 1.85,
  'electric-piano-1': 0.73,
  'electric-piano-2': 1.14,
  'harpsichord': 2.49,
  'clavinet': 0.19,
  // GM 8-15: Chromatic Percussion
  'celesta': 0.91,
  'glockenspiel': 4.70,
  'music-box': 0.19,
  'vibraphone': 1.31,
  'marimba': 1.82,
  'xylophone': 2.47,
  'tubular-bells': 1.63,
  'dulcimer': 0.19,
  // GM 16-23: Organ
  'drawbar-organ': 1.87,
  'percussive-organ': 0.19,
  'rock-organ': 0.19,
  'pipe-organ': 0.45,
  'reed-organ': 0.19,
  'accordion': 0.49,
  'harmonica': 0.19,
  'tango-accordion': 0.49,
  // GM 24-31: Guitar
  'acoustic-guitar-nylon': 1.30,
  'acoustic-guitar-steel': 3.74,
  'electric-guitar-jazz': 1.21,
  'electric-guitar-clean': 1.44,
  'electric-guitar-muted': 1.55,
  'overdriven-guitar': 0.70,
  'distortion-guitar': 0.35,
  'guitar-harmonics': 0.19,
  // GM 32-39: Bass
  'acoustic-bass': 3.44,
  'electric-bass': 1.05,
  'electric-bass-pick': 0.19,
  'fretless-bass': 0.19,
  'slap-bass-1': 0.19,
  'slap-bass-2': 0.19,
  'synth-bass-1': 0.61,
  'synth-bass-2': 1.01,
  // GM 40-47: Strings
  'violin': 0.30,
  'viola': 0.39,
  'cello': 0.40,
  'contrabass': 0.22,
  'tremolo-strings': 0.36,
  'pizzicato-strings': 0.73,
  'harp': 1.11,
  'timpani': 1.96,
  // GM 48-55: Ensemble
  'string-ensemble-1': 0.52,
  'string-ensemble-2': 0.35,
  'synth-strings-1': 0.44,
  'synth-strings-2': 0.62,
  'choir-aahs': 0.81,
  'voice-oohs': 0.19,
  'synth-choir': 0.45,
  'orchestra-hit': 0.19,
  // GM 56-63: Brass
  'trumpet': 0.34,
  'trombone': 0.33,
  'tuba': 0.27,
  'muted-trumpet': 0.34,
  'french-horn': 0.36,
  'brass-section': 0.47,
  'synth-brass-1': 0.37,
  'synth-brass-2': 0.62,
  // GM 64-71: Reed
  'soprano-sax': 0.90,
  'alto-saxophone': 0.33,
  'tenor-saxophone': 0.96,
  'baritone-sax': 0.51,
  'oboe': 0.51,
  'english-horn': 0.37,
  'bassoon': 0.35,
  'clarinet': 1.01,
  // GM 72-79: Pipe
  'piccolo': 0.46,
  'flute': 0.42,
  'recorder': 0.68,
  'pan-flute': 0.19,
  'blown-bottle': 0.19,
  'shakuhachi': 0.19,
  'whistle': 0.19,
  'ocarina': 0.22,
  // GM 80-87: Synth Lead
  'lead-square': 0.33,
  'lead-sawtooth': 0.19,
  'lead-calliope': 0.26,
  'lead-chiff': 0.19,
  'lead-charang': 0.19,
  'lead-voice': 0.19,
  'lead-fifths': 0.51,
  'lead-bass-lead': 0.44,
  // GM 88-95: Synth Pad
  'pad-new-age': 0.79,
  'pad-warm': 0.19,
  'pad-polysynth': 0.19,
  'pad-choir': 0.45,
  'pad-bowed': 0.56,
  'pad-metallic': 0.19,
  'pad-halo': 0.19,
  'pad-sweep': 0.44,
  // GM 96-103: Synth Effects
  'fx-rain': 0.19,
  'fx-soundtrack': 0.56,
  'fx-crystal': 0.25,
  'fx-atmosphere': 0.19,
  'fx-brightness': 0.19,
  'fx-goblins': 0.46,
  'fx-echoes': 0.19,
  'fx-sci-fi': 0.51,
  // GM 104-111: Ethnic
  'sitar': 2.25,
  'banjo': 0.19,
  'shamisen': 0.19,
  'koto': 0.19,
  'kalimba': 0.19,
  'bagpipe': 0.56,
  'fiddle': 0.30,
  'shanai': 0.70,
  // GM 112-119: Percussive
  'tinkle-bell': 0.19,
  'agogo': 0.19,
  'steel-drums': 0.54,
  'woodblock': 0.19,
  'taiko-drum': 0.19,
  'melodic-tom': 0.19,
  'synth-drum': 0.95,
  'reverse-cymbal': 0.19,
  // GM 120-127: Sound Effects
  'guitar-fret-noise': 0.19,
  'breath-noise': 0.19,
  'seashore': 0.19,
  'bird-tweet': 0.19,
  'telephone-ring': 0.19,
  'helicopter': 0.19,
  'applause': 0.19,
  'gunshot': 0.19,
  // Non-GM
  'drum-kit': 2.28,
};

/** Minimum gain applied to any instrument (-6 dB floor) */
const MINIMUM_INSTRUMENT_GAIN = 0.5;

/**
 * Look up the backend gain multiplier for an instrument.
 * Returns 1.0 for unknown instruments.
 *
 * Applies square-root compression to the calibrated LUFS-based gains.
 * LUFS integrates loudness over time, which over-penalizes sustaining
 * instruments (strings, brass, pads) relative to decaying instruments
 * (piano). Square root halves the dB correction, producing more natural
 * balance in a musical mix. A minimum floor of 0.5 (-6 dB) ensures no
 * instrument becomes inaudible in the mix.
 */
export function getBackendInstrumentGain(instrumentId: string): number {
  const calibrated = BACKEND_INSTRUMENT_GAIN[instrumentId] ?? 1.0;
  return Math.max(MINIMUM_INSTRUMENT_GAIN, Math.sqrt(calibrated));
}
