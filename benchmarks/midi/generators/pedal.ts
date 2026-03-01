/**
 * Sustain pedal stress-test MIDI generators.
 *
 * Tests handling of long sustain spans, pedal across chord changes,
 * and half-pedal (continuous CC) values.
 */

import { Midi } from '@tonejs/midi';
import type { GeneratorEntry } from './index';

/**
 * Sustain pedal (CC64) on at beat 1, 8 measures of quarter-note arpeggiated chords (C-E-G-C),
 * pedal off at beat 32. Tests 16 seconds of continuous sustain at 120 BPM.
 *
 * Exposes: Memory buildup from sustained samples, muddiness from overlapping decays.
 */
export function generateLongPedalSpan(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Long Pedal Span';

  const quarterDuration = 60 / 120;
  const arpeggio = [60, 64, 67, 72]; // C4, E4, G4, C5
  const totalBeats = 32; // 8 measures of 4/4

  // Pedal on at time 0
  track.addCC({ number: 64, value: 1, ticks: 0 });

  for (let i = 0; i < totalBeats; i++) {
    track.addNote({
      midi: arpeggio[i % 4],
      time: i * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: 0.65,
    });
  }

  // Pedal off at end
  const endTime = totalBeats * quarterDuration;
  const endTicks = totalBeats * midi.header.ppq;
  track.addCC({ number: 64, value: 0, ticks: endTicks });

  return {
    name: 'long-pedal-span',
    description: '32-beat continuous sustain pedal — exposes memory buildup from sustained samples and muddiness from overlapping decays',
    midi,
  };
}

/**
 * 4 different chords (C major, F major, G major, A minor), each 1 measure.
 * Pedal held continuously across all 4 chord changes.
 *
 * Exposes: Dissonant bleed when pedal sustains previous chord into new harmony.
 */
export function generatePedalAcrossChords(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Pedal Across Chords';

  const quarterDuration = 60 / 120;
  const chords = [
    [60, 64, 67],  // C major: C4, E4, G4
    [65, 69, 72],  // F major: F4, A4, C5
    [67, 71, 74],  // G major: G4, B4, D5
    [57, 60, 64],  // A minor: A3, C4, E4
  ];

  // Pedal on at time 0
  track.addCC({ number: 64, value: 1, ticks: 0 });

  for (let measure = 0; measure < chords.length; measure++) {
    const chord = chords[measure];
    const startTime = measure * 4 * quarterDuration; // Beat 1 of each measure

    for (const midiNote of chord) {
      track.addNote({
        midi: midiNote,
        time: startTime,
        duration: 4 * quarterDuration * 0.95, // Hold for full measure
        velocity: 0.7,
      });
    }
  }

  // Pedal off at end of bar 4
  const endTicks = 16 * midi.header.ppq; // 4 measures * 4 beats
  track.addCC({ number: 64, value: 0, ticks: endTicks });

  return {
    name: 'pedal-across-chords',
    description: 'Sustain pedal held across 4 different chord changes — exposes dissonant bleed when pedal sustains previous chord into new harmony',
    midi,
  };
}

/**
 * Sequence of CC64 values stepping through partial pedal: 0, 32/127, 64/127, 96/127,
 * 127/127, 96/127, 64/127, 32/127, 0 (normalized to 0-1 for @tonejs/midi).
 * One chord per pedal level, quarter-note chords.
 *
 * Exposes: Instruments/renderers that only support binary pedal (on/off) rather than continuous.
 */
export function generateHalfPedal(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Half Pedal';

  const quarterDuration = 60 / 120;
  const pedalValues = [0, 32, 64, 96, 127, 96, 64, 32, 0];
  const chord = [60, 64, 67]; // C major: C4, E4, G4

  for (let i = 0; i < pedalValues.length; i++) {
    const time = i * quarterDuration;
    const ticks = i * midi.header.ppq;

    // Set pedal level
    track.addCC({ number: 64, value: pedalValues[i] / 127, ticks });

    // Play chord
    for (const midiNote of chord) {
      track.addNote({
        midi: midiNote,
        time,
        duration: quarterDuration * 0.9,
        velocity: 0.7,
      });
    }
  }

  return {
    name: 'half-pedal',
    description: 'Stepped CC64 values from 0 to 127 and back — exposes instruments/renderers that only support binary pedal (on/off) rather than continuous',
    midi,
  };
}
