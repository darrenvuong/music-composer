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
/** Base URL for self-hosted VCSL (Versilian) samples on Cloudflare R2 */
export const R2_VCSL_URL = 'https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev/vcsl';
/** Base URL for self-hosted drum machine samples on Cloudflare R2 */
export const R2_DRUM_MACHINE_URL = 'https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev/drum-machines';

// --- Stem Export ---
/** Default sample rate for offline audio rendering */
export const STEM_SAMPLE_RATE = 44100;
/** Extra seconds added after the last note for reverb tail + sample release */
export const STEM_REVERB_TAIL_SECONDS = 2;
/** MP3 encoding bitrate in kbps for stem exports */
export const STEM_MP3_KBPS = 192;

// --- Recording ---
/** Milliseconds to wait for reverb tail before stopping a live recording */
export const RECORD_REVERB_TAIL_MS = 2000;

// --- Per-Instrument Gain Normalization ---
/**
 * Gain multipliers to normalize all instruments to SplendidGrandPiano's level.
 * Computed as pianoPeak / instrumentPeak (piano peak = 0.2510 at MIDI 60, vel 80).
 * Keys match instrumentLoader's cache key format: `${baseId}-${library}`.
 * Special keys: 'piano' (SplendidGrandPiano), 'drum-kit' (TR-808 DrumMachine).
 */
export const INSTRUMENT_GAIN: Record<string, number> = {
  // Special instruments
  'piano': 1.00,
  'drum-kit': 2.10,
  // VCSL instruments
  'glockenspiel-vcsl': 1.00,
  'harp-vcsl': 1.97,
  'harpsichord-vcsl': 3.74,
  'marimba-vcsl': 1.86,
  'pipe-organ-vcsl': 2.62,
  'recorder-vcsl': 1.00,
  'tenor-saxophone-vcsl': 1.96,
  'timpani-vcsl': 1.00,
  'tubular-bells-vcsl': 3.11,
  'vibraphone-vcsl': 0.82,
  'xylophone-vcsl': 0.90,
  // GM instruments
  'accordion-gm': 12.81,
  'acoustic-bass-gm': 1.94,
  'acoustic-guitar-nylon-gm': 2.65,
  'acoustic-guitar-steel-gm': 2.43,
  'agogo-gm': 2.85,
  'alto-saxophone-gm': 7.75,
  'applause-gm': 3.97,
  'bagpipe-gm': 9.62,
  'banjo-gm': 2.99,
  'baritone-sax-gm': 6.44,
  'bassoon-gm': 5.49,
  'bird-tweet-gm': 3.19,
  'blown-bottle-gm': 10.08,
  'brass-section-gm': 5.78,
  'breath-noise-gm': 4.58,
  'bright-piano-gm': 3.65,
  'celesta-gm': 2.63,
  'cello-gm': 13.72,
  'choir-aahs-gm': 13.21,
  'clarinet-gm': 4.97,
  'clavinet-gm': 3.43,
  'contrabass-gm': 4.82,
  'distortion-guitar-gm': 2.80,
  'drawbar-organ-gm': 5.49,
  'dulcimer-gm': 5.62,
  'electric-bass-gm': 0.96,
  'electric-bass-pick-gm': 4.16,
  'electric-grand-piano-gm': 2.46,
  'electric-guitar-clean-gm': 4.42,
  'electric-guitar-jazz-gm': 1.95,
  'electric-guitar-muted-gm': 3.34,
  'electric-piano-1-gm': 2.84,
  'electric-piano-2-gm': 3.21,
  'english-horn-gm': 7.21,
  'fiddle-gm': 7.09,
  'flute-gm': 14.18,
  'french-horn-gm': 9.16,
  'fretless-bass-gm': 2.18,
  'fx-atmosphere-gm': 4.43,
  'fx-brightness-gm': 11.67,
  'fx-crystal-gm': 12.30,
  'fx-echoes-gm': 8.26,
  'fx-goblins-gm': 3.84,
  'fx-rain-gm': 7.58,
  'fx-sci-fi-gm': 5.78,
  'fx-soundtrack-gm': 32.60,
  'glockenspiel-gm': 1.37,
  'guitar-fret-noise-gm': 4.24,
  'guitar-harmonics-gm': 2.49,
  'gunshot-gm': 1.27,
  'harmonica-gm': 8.72,
  'harp-gm': 3.58,
  'harpsichord-gm': 3.60,
  'helicopter-gm': 6.71,
  'honky-tonk-piano-gm': 1.75,
  'kalimba-gm': 4.66,
  'koto-gm': 1.80,
  'lead-bass-lead-gm': 5.93,
  'lead-calliope-gm': 2.72,
  'lead-charang-gm': 4.24,
  'lead-chiff-gm': 5.81,
  'lead-fifths-gm': 11.11,
  'lead-sawtooth-gm': 9.40,
  'lead-square-gm': 6.44,
  'lead-voice-gm': 14.18,
  'marimba-gm': 1.81,
  'melodic-tom-gm': 1.41,
  'music-box-gm': 1.92,
  'muted-trumpet-gm': 7.09,
  'oboe-gm': 9.77,
  'ocarina-gm': 4.39,
  'orchestra-hit-gm': 3.49,
  'overdriven-guitar-gm': 1.80,
  'pad-bowed-gm': 8.81,
  'pad-choir-gm': 4.47,
  'pad-halo-gm': 9.92,
  'pad-metallic-gm': 7.72,
  'pad-new-age-gm': 5.70,
  'pad-polysynth-gm': 6.39,
  'pad-sweep-gm': 5.47,
  'pad-warm-gm': 5.74,
  'pan-flute-gm': 9.30,
  'percussive-organ-gm': 8.51,
  'piano-gm': 6.91,
  'piccolo-gm': 5.93,
  'pipe-organ-gm': 3.53,
  'pizzicato-strings-gm': 5.52,
  'recorder-gm': 15.79,
  'reed-organ-gm': 2.10,
  'reverse-cymbal-gm': 8.54,
  'rock-organ-gm': 8.51,
  'seashore-gm': 2.49,
  'shakuhachi-gm': 5.73,
  'shamisen-gm': 2.54,
  'shanai-gm': 6.97,
  'sitar-gm': 5.34,
  'slap-bass-1-gm': 5.22,
  'slap-bass-2-gm': 2.31,
  'soprano-sax-gm': 8.84,
  'steel-drums-gm': 2.70,
  'string-ensemble-1-gm': 5.18,
  'string-ensemble-2-gm': 20.24,
  'synth-bass-1-gm': 3.47,
  'synth-bass-2-gm': 2.04,
  'synth-brass-1-gm': 8.72,
  'synth-brass-2-gm': 7.51,
  'synth-choir-gm': 5.73,
  'synth-drum-gm': 2.11,
  'synth-strings-1-gm': 10.73,
  'synth-strings-2-gm': 8.75,
  'taiko-drum-gm': 1.75,
  'tango-accordion-gm': 7.21,
  'telephone-ring-gm': 3.72,
  'tenor-saxophone-gm': 4.25,
  'timpani-gm': 1.49,
  'tinkle-bell-gm': 2.08,
  'tremolo-strings-gm': 7.72,
  'trombone-gm': 11.51,
  'trumpet-gm': 5.03,
  'tuba-gm': 4.90,
  'tubular-bells-gm': 2.24,
  'vibraphone-gm': 4.25,
  'viola-gm': 10.73,
  'violin-gm': 16.73,
  'voice-oohs-gm': 8.90,
  'whistle-gm': 6.29,
  'woodblock-gm': 1.67,
  'xylophone-gm': 5.73,
};

/**
 * Look up the gain multiplier for an instrument.
 * For 'piano' and 'drum-kit', uses the special key directly.
 * For others, builds the cache key from instrumentId and library.
 * Returns 1.0 for unknown instruments (no boost or cut).
 */
export function getInstrumentGain(instrumentId: string, library?: string): number {
  // Special instruments use their ID directly
  if (instrumentId === 'piano' || instrumentId === 'drum-kit') {
    return INSTRUMENT_GAIN[instrumentId] ?? 1.0;
  }
  // Build cache-key-style lookup
  if (library) {
    return INSTRUMENT_GAIN[`${instrumentId}-${library}`] ?? 1.0;
  }
  return 1.0;
}
