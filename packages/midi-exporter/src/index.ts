/**
 * MIDI Exporter package
 *
 * Converts Composition data to MIDI binary format using @tonejs/midi.
 * Supports round-trip verification: Composition -> MIDI -> parse -> verify.
 *
 * Two export modes:
 * - compositionToMidi: single-track MIDI (client-side file export)
 * - compositionToMultiTrackMidi: multi-track MIDI (backend per-instrument rendering)
 */

export {
  compositionToMidi,
  compositionToMidiBlob,
  compositionToMultiTrackMidi,
  compositionTrackToMidi,
  INSTRUMENT_GM_PROGRAM,
} from './MidiExporter';
