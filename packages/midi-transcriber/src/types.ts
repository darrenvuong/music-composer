/**
 * Types for MIDI transcription
 */

/**
 * A single MIDI note event with timing and velocity
 */
export interface MIDINote {
  /** MIDI note number (0-127) */
  midi: number;
  /** Note name (e.g., "C4", "F#5") */
  name: string;
  /** Start time in ticks */
  ticks: number;
  /** Duration in ticks */
  durationTicks: number;
  /** Velocity (0-127) */
  velocity: number;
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
  /** All notes from all tracks */
  notes: MIDINote[];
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
