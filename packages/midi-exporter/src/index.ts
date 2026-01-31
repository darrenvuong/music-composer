/**
 * MIDI Exporter package
 *
 * Converts Composition data to MIDI binary format using @tonejs/midi.
 * Supports round-trip verification: Composition -> MIDI -> parse -> verify.
 */

export { compositionToMidi, compositionToMidiBlob } from './MidiExporter';
