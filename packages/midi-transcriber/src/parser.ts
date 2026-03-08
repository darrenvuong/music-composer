/**
 * MIDI file parser using @tonejs/midi
 */

import { Midi } from '@tonejs/midi';
import type { ParsedMIDI, MIDINote, MIDIPedalEvent, MIDIVolumeEvent, TempoEvent, TimeSignatureEvent, KeySignature } from './types';

/**
 * Parse a MIDI file buffer and extract all relevant data
 *
 * @param buffer - The MIDI file as an ArrayBuffer or Uint8Array
 * @returns ParsedMIDI object with PPQ, tempo changes, time signatures, key signatures, and notes
 */
export function parseMidiFile(buffer: ArrayBuffer | Uint8Array): ParsedMIDI {
  // Parse the MIDI file using @tonejs/midi
  const midi = new Midi(buffer);

  // Extract PPQ (pulses per quarter note)
  const ppq = midi.header.ppq;

  // Extract tempo events
  const tempos: TempoEvent[] = midi.header.tempos.map((t) => ({
    ticks: t.ticks,
    bpm: t.bpm,
    microsecondsPerBeat: Math.round(60000000 / t.bpm), // Convert BPM to microseconds per beat
  }));

  // Extract time signature events
  const timeSignatures: TimeSignatureEvent[] = midi.header.timeSignatures.map((ts) => ({
    ticks: ts.ticks,
    numerator: ts.timeSignature[0],
    denominator: ts.timeSignature[1],
  }));

  // Extract key signature (if present)
  // Note: @tonejs/midi had a key signature encoding bug (indexOf+7 instead of indexOf-7).
  // We patch it via pnpm.patchedDependencies to fix the round-trip.
  let keySignature: KeySignature | undefined;
  if (midi.header.keySignatures.length > 0) {
    // Use the first key signature (most common case)
    const ks = midi.header.keySignatures[0];
    if (ks.key) {
      keySignature = {
        key: ks.key,
        scale: ks.scale as "major" | "minor",
        sharpsFlats: calculateSharpsFlats(ks.key, ks.scale),
        confidence: 1.0, // Explicit meta event = full confidence
      };
    }
  }

  // Extract all notes from all tracks, preserving track information
  const notes: MIDINote[] = [];
  const trackNames: string[] = [];
  const trackInstruments: Array<{ programNumber: number; name: string; family: string; channel: number }> = [];
  const tracksWithNotes = new Set<number>();
  let noteIndex = 0;

  for (let trackIndex = 0; trackIndex < midi.tracks.length; trackIndex++) {
    const track = midi.tracks[trackIndex];
    const trackName = track.name || `Track ${trackIndex + 1}`;
    trackNames.push(trackName);

    // Extract GM instrument info from @tonejs/midi track
    // track.instrument is always present — parsed from program change events
    // track.channel is the MIDI channel (0-15; channel 9 = drums)
    trackInstruments.push({
      programNumber: track.instrument.number,
      name: track.instrument.name,
      family: track.instrument.family,
      channel: track.channel,
    });

    for (const note of track.notes) {
      tracksWithNotes.add(trackIndex);
      notes.push({
        id: `note_${noteIndex++}`,
        midi: note.midi,
        name: note.name,
        time: note.time,
        ticks: note.ticks,
        duration: note.duration,
        durationTicks: note.durationTicks,
        velocity: note.velocity, // Keep normalized velocity (0-1)
        trackIndex,
        trackName,
      });
    }
  }

  // Extract pedal events (CC64 sustain, CC66 sostenuto, CC67 soft) from all tracks
  const pedalEvents: MIDIPedalEvent[] = [];

  // Pedal CC numbers and their types
  const pedalCCs: Array<{ cc: number; pedalType: 'sustain' | 'sostenuto' | 'soft' }> = [
    { cc: 64, pedalType: 'sustain' },
    { cc: 66, pedalType: 'sostenuto' },
    { cc: 67, pedalType: 'soft' },
  ];

  for (let trackIndex = 0; trackIndex < midi.tracks.length; trackIndex++) {
    const track = midi.tracks[trackIndex];
    for (const { cc, pedalType } of pedalCCs) {
      const events = track.controlChanges?.[cc];
      if (events) {
        for (const event of events) {
          pedalEvents.push({
            ticks: event.ticks,
            time: event.time,
            value: event.value,
            isDown: event.value >= 0.5, // >= 64/127 is pedal down
            pedalType,
            trackIndex,
          });
        }
      }
    }
  }

  // Sort pedal events by time
  pedalEvents.sort((a, b) => a.ticks - b.ticks);

  // Extract volume/expression events (CC7, CC11) from all tracks
  const volumeEvents: MIDIVolumeEvent[] = [];

  const volumeCCs: Array<{ cc: number; type: 'volume' | 'expression' }> = [
    { cc: 7, type: 'volume' },
    { cc: 11, type: 'expression' },
  ];

  for (let trackIndex = 0; trackIndex < midi.tracks.length; trackIndex++) {
    const track = midi.tracks[trackIndex];
    for (const { cc, type } of volumeCCs) {
      const events = track.controlChanges?.[cc];
      if (events) {
        for (const event of events) {
          volumeEvents.push({
            ticks: event.ticks,
            time: event.time,
            value: event.value,
            type,
            trackIndex,
          });
        }
      }
    }
  }

  // Sort volume events by time
  volumeEvents.sort((a, b) => a.ticks - b.ticks);

  return {
    ppq,
    tempos,
    timeSignatures,
    keySignature,
    notes,
    pedalEvents,
    volumeEvents,
    trackCount: tracksWithNotes.size,
    trackNames,
    trackInstruments,
  };
}

/**
 * Calculate the number of sharps (positive) or flats (negative) for a key signature
 */
function calculateSharpsFlats(key: string, scale: string): number {
  // Circle of fifths for major keys
  const majorKeys: Record<string, number> = {
    'C': 0,
    'G': 1,
    'D': 2,
    'A': 3,
    'E': 4,
    'B': 5,
    'F#': 6,
    'Gb': -6,
    'Db': -5,
    'Ab': -4,
    'Eb': -3,
    'Bb': -2,
    'F': -1,
  };

  // Minor keys are 3 semitones below their relative major
  const minorKeys: Record<string, number> = {
    'Am': 0,
    'Em': 1,
    'Bm': 2,
    'F#m': 3,
    'C#m': 4,
    'G#m': 5,
    'D#m': 6,
    'Ebm': -6,
    'Bbm': -5,
    'Fm': -4,
    'Cm': -3,
    'Gm': -2,
    'Dm': -1,
  };

  if (scale === 'major') {
    return majorKeys[key] ?? 0;
  } else {
    return minorKeys[key] ?? 0;
  }
}
