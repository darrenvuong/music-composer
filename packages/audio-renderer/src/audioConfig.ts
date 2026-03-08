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
/** Exponent applied to combined CC7*CC11 volume to match frontend's pre-velocity-curve application */
export const VOLUME_EXPRESSION_CURVE_POWER = 2;

// --- Velocity / Dynamics ---
/** Default MIDI velocity (0-127) when not specified */
export const DEFAULT_VELOCITY = 80;
/** Default velocity curve applied during MIDI export */
export const DEFAULT_VELOCITY_CURVE = 'square' as const;

// --- Normalization ---
/** Target peak level in dBFS for peak normalization */
export const PEAK_NORMALIZE_TARGET_DB = -1;

// --- Per-Instrument Backend Gain Normalization ---
/**
 * Backend per-instrument gain multipliers for sfizz rendering.
 * All instruments normalize to Salamander piano level.
 *
 * INITIAL VALUES: All set to 1.0. Must be calibrated after SFZ libraries
 * are uploaded to R2 and testable with sfizz_render. Calibration process:
 * render each instrument at MIDI note 60, velocity 80, measure peak,
 * compute gain = salamanderPeak / instrumentPeak.
 *
 * Keys are frontend instrument IDs (same as SOUNDFONT_MAP keys).
 */
export const BACKEND_INSTRUMENT_GAIN: Record<string, number> = {
  // GM 0-7: Piano
  'piano': 1.0,
  'bright-piano': 1.0,
  'electric-grand-piano': 1.0,
  'honky-tonk-piano': 1.0,
  'electric-piano-1': 1.0,
  'electric-piano-2': 1.0,
  'harpsichord': 1.0,
  'clavinet': 1.0,
  // GM 8-15: Chromatic Percussion
  'celesta': 1.0,
  'glockenspiel': 1.0,
  'music-box': 1.0,
  'vibraphone': 1.0,
  'marimba': 1.0,
  'xylophone': 1.0,
  'tubular-bells': 1.0,
  'dulcimer': 1.0,
  // GM 16-23: Organ
  'drawbar-organ': 1.0,
  'percussive-organ': 1.0,
  'rock-organ': 1.0,
  'pipe-organ': 1.0,
  'reed-organ': 1.0,
  'accordion': 1.0,
  'harmonica': 1.0,
  'tango-accordion': 1.0,
  // GM 24-31: Guitar
  'acoustic-guitar-nylon': 1.0,
  'acoustic-guitar-steel': 1.0,
  'electric-guitar-jazz': 1.0,
  'electric-guitar-clean': 1.0,
  'electric-guitar-muted': 1.0,
  'overdriven-guitar': 1.0,
  'distortion-guitar': 1.0,
  'guitar-harmonics': 1.0,
  // GM 32-39: Bass
  'acoustic-bass': 1.0,
  'electric-bass': 1.0,
  'electric-bass-pick': 1.0,
  'fretless-bass': 1.0,
  'slap-bass-1': 1.0,
  'slap-bass-2': 1.0,
  'synth-bass-1': 1.0,
  'synth-bass-2': 1.0,
  // GM 40-47: Strings
  'violin': 1.0,
  'viola': 1.0,
  'cello': 1.0,
  'contrabass': 1.0,
  'tremolo-strings': 1.0,
  'pizzicato-strings': 1.0,
  'harp': 1.0,
  'timpani': 1.0,
  // GM 48-55: Ensemble
  'string-ensemble-1': 1.0,
  'string-ensemble-2': 1.0,
  'synth-strings-1': 1.0,
  'synth-strings-2': 1.0,
  'choir-aahs': 1.0,
  'voice-oohs': 1.0,
  'synth-choir': 1.0,
  'orchestra-hit': 1.0,
  // GM 56-63: Brass
  'trumpet': 1.0,
  'trombone': 1.0,
  'tuba': 1.0,
  'muted-trumpet': 1.0,
  'french-horn': 1.0,
  'brass-section': 1.0,
  'synth-brass-1': 1.0,
  'synth-brass-2': 1.0,
  // GM 64-71: Reed
  'soprano-sax': 1.0,
  'alto-saxophone': 1.0,
  'tenor-saxophone': 1.0,
  'baritone-sax': 1.0,
  'oboe': 1.0,
  'english-horn': 1.0,
  'bassoon': 1.0,
  'clarinet': 1.0,
  // GM 72-79: Pipe
  'piccolo': 1.0,
  'flute': 1.0,
  'recorder': 1.0,
  'pan-flute': 1.0,
  'blown-bottle': 1.0,
  'shakuhachi': 1.0,
  'whistle': 1.0,
  'ocarina': 1.0,
  // GM 80-87: Synth Lead
  'lead-square': 1.0,
  'lead-sawtooth': 1.0,
  'lead-calliope': 1.0,
  'lead-chiff': 1.0,
  'lead-charang': 1.0,
  'lead-voice': 1.0,
  'lead-fifths': 1.0,
  'lead-bass-lead': 1.0,
  // GM 88-95: Synth Pad
  'pad-new-age': 1.0,
  'pad-warm': 1.0,
  'pad-polysynth': 1.0,
  'pad-choir': 1.0,
  'pad-bowed': 1.0,
  'pad-metallic': 1.0,
  'pad-halo': 1.0,
  'pad-sweep': 1.0,
  // GM 96-103: Synth Effects
  'fx-rain': 1.0,
  'fx-soundtrack': 1.0,
  'fx-crystal': 1.0,
  'fx-atmosphere': 1.0,
  'fx-brightness': 1.0,
  'fx-goblins': 1.0,
  'fx-echoes': 1.0,
  'fx-sci-fi': 1.0,
  // GM 104-111: Ethnic
  'sitar': 1.0,
  'banjo': 1.0,
  'shamisen': 1.0,
  'koto': 1.0,
  'kalimba': 1.0,
  'bagpipe': 1.0,
  'fiddle': 1.0,
  'shanai': 1.0,
  // GM 112-119: Percussive
  'tinkle-bell': 1.0,
  'agogo': 1.0,
  'steel-drums': 1.0,
  'woodblock': 1.0,
  'taiko-drum': 1.0,
  'melodic-tom': 1.0,
  'synth-drum': 1.0,
  'reverse-cymbal': 1.0,
  // GM 120-127: Sound Effects
  'guitar-fret-noise': 1.0,
  'breath-noise': 1.0,
  'seashore': 1.0,
  'bird-tweet': 1.0,
  'telephone-ring': 1.0,
  'helicopter': 1.0,
  'applause': 1.0,
  'gunshot': 1.0,
  // Non-GM
  'drum-kit': 1.0,
};

/**
 * Look up the backend gain multiplier for an instrument.
 * Returns 1.0 for unknown instruments.
 */
export function getBackendInstrumentGain(instrumentId: string): number {
  return BACKEND_INSTRUMENT_GAIN[instrumentId] ?? 1.0;
}
