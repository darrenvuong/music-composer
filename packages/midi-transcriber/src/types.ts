/**
 * Types for MIDI transcription
 */

/**
 * A single MIDI note event with timing and velocity
 */
export interface MIDINote {
  /** Unique identifier for the note */
  id: string;
  /** MIDI note number (0-127) */
  midi: number;
  /** Note name (e.g., "C4", "F#5") */
  name: string;
  /** Start time in seconds */
  time: number;
  /** Start time in ticks */
  ticks: number;
  /** Duration in seconds */
  duration: number;
  /** Duration in ticks */
  durationTicks: number;
  /** Velocity (0.0-1.0 normalized) */
  velocity: number;
  /** Index of the MIDI track this note came from */
  trackIndex: number;
  /** Name of the MIDI track (if available) */
  trackName?: string;
}

/**
 * Tempo change event
 */
export interface TempoEvent {
  /** Time in ticks where tempo changes */
  ticks: number;
  /** Tempo in beats per minute */
  bpm: number;
  /** Microseconds per quarter note */
  microsecondsPerBeat: number;
}

/**
 * Time signature event
 */
export interface TimeSignatureEvent {
  /** Time in ticks where time signature changes */
  ticks: number;
  /** Numerator (beats per measure) */
  numerator: number;
  /** Denominator (note value that gets the beat) */
  denominator: number;
}

/**
 * Raw MIDI pedal event (CC64 sustain, CC66 sostenuto, CC67 soft)
 */
export interface MIDIPedalEvent {
  /** Time in ticks */
  ticks: number;
  /** Time in seconds */
  time: number;
  /** Pedal value (0-1 normalized, >= 0.5 is down) */
  value: number;
  /** Whether pedal is pressed */
  isDown: boolean;
  /** Type of pedal: 'sustain' (CC64), 'sostenuto' (CC66), 'soft' (CC67) */
  pedalType: 'sustain' | 'sostenuto' | 'soft';
  /** Index of the MIDI track this event came from */
  trackIndex: number;
}

/**
 * MIDI control change event for volume/expression (CC7, CC11)
 */
export interface MIDIVolumeEvent {
  /** Time in ticks */
  ticks: number;
  /** Time in seconds */
  time: number;
  /** Value (0-1 normalized) */
  value: number;
  /** Type: 'volume' (CC7) or 'expression' (CC11) */
  type: 'volume' | 'expression';
  /** Index of the MIDI track this event came from */
  trackIndex: number;
}

/**
 * Key signature information
 */
export interface KeySignature {
  /** Key signature (e.g., "C", "Am", "F#", "Bbm") */
  key: string;
  /** Scale type ("major" or "minor") */
  scale: "major" | "minor";
  /** Number of sharps (positive) or flats (negative) */
  sharpsFlats: number;
  /** Confidence level (0.0-1.0) - 1.0 for explicit meta event, <1.0 for inferred */
  confidence: number;
}

/**
 * Parsed MIDI data from a file
 */
export interface ParsedMIDI {
  /** Pulses per quarter note (ticks per beat) */
  ppq: number;
  /** All tempo changes in the file */
  tempos: TempoEvent[];
  /** All time signature changes in the file */
  timeSignatures: TimeSignatureEvent[];
  /** Key signature (if present in meta events) */
  keySignature?: KeySignature;
  /** All notes from all tracks (with trackIndex preserved) */
  notes: MIDINote[];
  /** Pedal events (CC64 sustain, CC66 sostenuto, CC67 soft) */
  pedalEvents: MIDIPedalEvent[];
  /** Volume and expression events (CC7, CC11) */
  volumeEvents: MIDIVolumeEvent[];
  /** Number of tracks in the MIDI file that contain notes */
  trackCount: number;
  /** Track names from MIDI file (if available) */
  trackNames: string[];
  /** Instrument info per track (GM program number, name, family, channel) */
  trackInstruments: Array<{ programNumber: number; name: string; family: string; channel: number }>;
}

/**
 * Extracted metadata from MIDI file
 */
export interface MetaData {
  /** Primary tempo in BPM (defaults to 120 if not specified) */
  tempo: number;
  /** Time signature numerator (defaults to 4) */
  timeSignatureNumerator: number;
  /** Time signature denominator (defaults to 4) */
  timeSignatureDenominator: number;
  /** Key signature (if present) */
  keySignature?: KeySignature;
}

/**
 * Configuration for tuplet detection
 */
export interface TupletDetectionConfig {
  /** Grid size for quantization (8 = 8th notes, 16 = 16th notes) */
  quantizationGrid: number;
  /** Tolerance in ticks for timing variations */
  toleranceTicks: number;
}

/**
 * Configuration for tie detection
 */
export interface TieDetectionConfig {
  /** Maximum gap in ticks between notes to consider a tie */
  maxGapTicks: number;
  /** Require same pitch for tie detection */
  requireSamePitch: boolean;
}

/**
 * Configuration for dynamics mapping
 */
export interface DynamicsConfig {
  /** Use percentile-based mapping for narrow velocity ranges */
  usePercentiles: boolean;
  /** Fixed velocity ranges for each dynamic level [min, max] */
  ranges: {
    ppp: [number, number];
    pp: [number, number];
    p: [number, number];
    mp: [number, number];
    mf: [number, number];
    f: [number, number];
    ff: [number, number];
    fff: [number, number];
  };
}

/**
 * Configuration for transcription process
 */
export interface TranscriptionConfig {
  /** Tuplet detection settings */
  tupletDetection: TupletDetectionConfig;
  /** Tie detection settings */
  tieDetection: TieDetectionConfig;
  /** Dynamics mapping settings */
  dynamics: DynamicsConfig;
}

/**
 * Default transcription configuration
 */
export const DEFAULT_CONFIG: TranscriptionConfig = {
  tupletDetection: {
    quantizationGrid: 8, // 8th note grid
    toleranceTicks: 10, // ~10ms tolerance at 480 PPQ, 120 BPM
  },
  tieDetection: {
    maxGapTicks: 3, // Tight gap tolerance — real ties from DAW note-splitting have near-zero gaps
    requireSamePitch: true, // Standard ties require same pitch
  },
  dynamics: {
    usePercentiles: true, // Auto-switch to percentiles for narrow ranges
    ranges: {
      ppp: [0, 15],
      pp: [16, 31],
      p: [32, 47],
      mp: [48, 63],
      mf: [64, 79],
      f: [80, 95],
      ff: [96, 111],
      fff: [112, 127],
    },
  },
};
