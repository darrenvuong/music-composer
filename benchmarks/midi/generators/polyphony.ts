/**
 * Polyphony stress-test MIDI generators.
 *
 * Tests maximum voice count, thick chord rendering,
 * and rapid note triggering.
 */

import { Midi } from '@tonejs/midi';
import type { GeneratorEntry } from './index';

/**
 * 12 simultaneous notes sustained for 4 beats (full chromatic cluster C4-B4).
 * Then 10 simultaneous notes (C major + D major chord stack). Then 8 notes.
 * Tests maximum voice count.
 *
 * Exposes: Voice stealing, dropped notes in dense textures.
 */
export function generateDensePolyphony(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(90);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Dense Polyphony';

  const quarterDuration = 60 / 90;
  const holdDuration = 4 * quarterDuration; // 4 beats

  // Section 1: 12-note chromatic cluster C4-B4 (MIDI 60-71)
  for (let i = 0; i < 12; i++) {
    track.addNote({
      midi: 60 + i,
      time: 0,
      duration: holdDuration * 0.95,
      velocity: 0.7,
    });
  }

  // Section 2: 10 simultaneous notes (C major + D major chord stack)
  const section2Notes = [60, 64, 67, 72, 62, 66, 69, 74, 76, 79]; // C+D major stacked
  const section2Start = holdDuration;
  for (const midiNote of section2Notes) {
    track.addNote({
      midi: midiNote,
      time: section2Start,
      duration: holdDuration * 0.95,
      velocity: 0.7,
    });
  }

  // Section 3: 8 simultaneous notes (wide voicing)
  const section3Notes = [36, 48, 55, 60, 64, 67, 72, 84]; // Spread across octaves
  const section3Start = holdDuration * 2;
  for (const midiNote of section3Notes) {
    track.addNote({
      midi: midiNote,
      time: section3Start,
      duration: holdDuration * 0.95,
      velocity: 0.7,
    });
  }

  return {
    name: 'dense-polyphony',
    description: '12, 10, then 8 simultaneous voices — exposes voice stealing and dropped notes in dense textures',
    midi,
  };
}

/**
 * Series of increasingly thick chords: 3-note triad, 4-note seventh, 5-note ninth,
 * 6-note eleventh, 7-note thirteenth, 8-note cluster, 10-note two-hand spread.
 * Each chord held for 2 beats.
 *
 * Exposes: Rendering artifacts when polyphony exceeds instrument sample limits.
 */
export function generateThickChords(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(100);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Thick Chords';

  const quarterDuration = 60 / 100;
  const holdDuration = 2 * quarterDuration;

  const chords = [
    [60, 64, 67],                             // C major triad (3)
    [60, 64, 67, 71],                         // C major 7th (4)
    [60, 64, 67, 71, 74],                     // C major 9th (5)
    [60, 64, 67, 71, 74, 77],                 // C major 11th (6)
    [60, 64, 67, 71, 74, 77, 81],             // C major 13th (7)
    [60, 62, 64, 65, 67, 69, 71, 72],         // C major cluster (8)
    [36, 48, 55, 60, 64, 67, 72, 76, 79, 84], // Two-hand spread (10)
  ];

  for (let i = 0; i < chords.length; i++) {
    const startTime = i * holdDuration;
    for (const midiNote of chords[i]) {
      track.addNote({
        midi: midiNote,
        time: startTime,
        duration: holdDuration * 0.95,
        velocity: 0.7,
      });
    }
  }

  return {
    name: 'thick-chords',
    description: 'Increasingly thick chords from 3 to 10 notes — exposes rendering artifacts when polyphony exceeds instrument sample limits',
    midi,
  };
}

/**
 * Continuous 32nd-note arpeggios (C major, 3 octaves) at 140 BPM for 4 measures.
 * Notes are very short (duration = 90% of 32nd note).
 *
 * Exposes: Timing precision, note-on/note-off race conditions, sample triggering latency.
 */
export function generateRapidArpeggios(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(140);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Rapid Arpeggios';

  const thirtySecondDuration = 60 / 140 / 8; // quarter / 8
  // C major arpeggio across 3 octaves: C4, E4, G4, C5, E5, G5, C6
  const arpeggio = [60, 64, 67, 72, 76, 79, 84];
  const totalNotes = 4 * 4 * 8; // 4 measures * 4 beats * 8 subdivisions = 128 notes

  for (let i = 0; i < totalNotes; i++) {
    track.addNote({
      midi: arpeggio[i % arpeggio.length],
      time: i * thirtySecondDuration,
      duration: thirtySecondDuration * 0.9,
      velocity: 0.65,
    });
  }

  return {
    name: 'rapid-arpeggios',
    description: '32nd-note arpeggios at 140 BPM for 4 measures — exposes timing precision, note-on/note-off race conditions, and sample triggering latency',
    midi,
  };
}
