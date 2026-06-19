/**
 * Audio Bridge Package
 *
 * Abstracts platform-specific audio implementations for the music composer app.
 * Provides a unified API for playing notes across web and native platforms.
 *
 * ## Current Status (Proof of Concept)
 *
 * - **Web**: Full support via Tone.js with synthesizer sounds
 * - **Native**: Placeholder (logs to console) - full implementation in Phase 5
 *
 * ## Quick Start
 *
 * ```typescript
 * import { initAudio, playNote } from 'audio-bridge';
 *
 * // Initialize on first user interaction
 * await initAudio();
 *
 * // Play notes
 * playNote({ step: 'C', octave: 4 }, { numerator: 1, denominator: 4 });
 * ```
 *
 * ## Phase 5 Roadmap
 *
 * The following features will be added in Phase 5 (Audio Playback Engine):
 *
 * - Piano soundfont samples for realistic sound
 * - Native iOS audio via AVAudioEngine
 * - Native Android audio via Oboe
 * - MIDI output and file export
 * - Full composition playback with tempo control
 * - Metronome
 *
 * @packageDocumentation
 */

// Note playback
export {
  initAudio,
  isAudioInitialized,
  playNote,
  playChord,
  stopAllNotes,
  // Composition playback
  isPlaybackActive,
  isPlaybackPaused,
  getPlaybackPosition,
  stopPlayback,
  pausePlayback,
  resumePlayback,
  playComposition,
  // Instrument selection
  setInstrument,
  ensureDefaultInstrument,
  getCurrentInstrument,
  // Debug counters
  getNotesPlayedCount,
  getNotesSkippedCount,
  // Audio graph access (for recording)
  getMasterOutput,
} from './notePlayer';
export type { ScheduledNote, PlayCompositionOptions, InstrumentType } from './notePlayer';

// Instrument loader for multi-track playback
export {
  instrumentLoader,
  loadInstrument,
  getLoadedInstrument,
  isInstrumentReady,
  isInstrumentLoading,
  InstrumentLoader,
} from './instrumentLoader';
export type { LoadedInstrument } from './instrumentLoader';

// Sound effects loader using GM soundfont instruments
export { soundEffectLoader, SoundEffectLoader } from './soundEffectLoader';
export type { SoundEffectLoadOptions, SoundEffectPlayOptions } from './types';

// Legacy interface (will be expanded in Phase 5)
export interface AudioPlayer {
  play(): Promise<void>;
  pause(): void;
  stop(): void;
}

// Velocity curve utilities
export {
  applyVelocityCurve,
  getVelocityCurve,
  setVelocityCurve,
} from './velocityCurve';
export type { VelocityCurve } from './velocityCurve';

// Stem export utilities
export {
  exportStem,
  exportAllStems,
  exportStemsAsZip,
  exportMix,
} from './stemExport';
export type { StemExportOptions, ExportedStem, MixExportOptions } from './stemExport';

// Frontend mix recording (captures live playback output)
export { startRecording } from './recordMix';
export type { RecordingSession } from './recordMix';

// Instrument loudness measurement (console tool)
export { measureInstrumentLevels } from './instrumentMeter';
export type { InstrumentLevel } from './instrumentMeter';

export const AUDIO_BRIDGE_VERSION = '0.1.0';
