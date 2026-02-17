/**
 * MIDI Transcriber
 *
 * Parses MIDI files and extracts musical metadata.
 */

export * from './types';
export * from './parser';
export * from './metaExtractor';
export * from './keyDetector';
export * from './tieDetector';
export * from './tupletDetector';
export * from './dynamicsMapper';

// Pipeline
export {
  transcribeMidi,
  transcribeMidiFromBase64,
  summarizeTranscription,
  type TranscriptionResult,
} from './transcriber';

// Composition converter
export { toComposition, ticksToDuration, midiToPitch } from './toComposition';

// GM instrument mapping
export { gmProgramToInstrumentId } from './gmInstrumentMap';
