/**
 * Dynamics stress-test MIDI generators.
 *
 * Tests instrument and renderer behavior across the full velocity spectrum,
 * smooth transitions, and abrupt dynamic shifts.
 */

import { Midi } from '@tonejs/midi';
import type { GeneratorEntry } from './index';

/**
 * Full pp-to-ff spectrum. Single melody line (C major scale ascending 2 octaves),
 * each note at a different velocity: pp=20, p=40, mp=55, mf=70, f=90, ff=110, fff=127.
 *
 * Exposes: Instruments that clip at high velocity or are inaudible at low velocity.
 */
export function generateDynamicsRange(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Dynamics Range';

  // C major scale ascending from C4 (MIDI 60) — 2 octaves = 15 notes (C4 to C6)
  const velocities = [20, 40, 55, 70, 90, 110, 127];
  const scale = [0, 2, 4, 5, 7, 9, 11]; // C major intervals
  const quarterDuration = 60 / 120; // 0.5 seconds

  for (let i = 0; i < velocities.length; i++) {
    const octaveOffset = Math.floor(i / 7) * 12;
    const scaleIndex = i % 7;
    const midiNote = 60 + octaveOffset + scale[scaleIndex];

    track.addNote({
      midi: midiNote,
      time: i * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: velocities[i] / 127,
    });
  }

  return {
    name: 'dynamics-range',
    description: 'Full pp-to-fff velocity spectrum — exposes instruments that clip at high velocity or are inaudible at low velocity',
    midi,
  };
}

/**
 * 16-note ascending scale (C3 to C5) with linear velocity increase from 30 to 120 (crescendo),
 * followed by 16-note descending scale with linear velocity decrease from 120 to 30 (decrescendo).
 *
 * Exposes: Non-smooth volume transitions, quantized dynamics steps.
 */
export function generateCrescendoDecrescendo(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(100);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Crescendo-Decrescendo';

  const eighthDuration = 60 / 100 / 2; // eighth note at 100 BPM
  const scale = [0, 2, 4, 5, 7, 9, 11, 12]; // C major scale + octave

  // Crescendo: 16 notes ascending C3 to C5 with velocity 30 -> 120
  for (let i = 0; i < 16; i++) {
    const octaveOffset = Math.floor(i / 8) * 12;
    const scaleIndex = i % 8;
    const midiNote = 48 + octaveOffset + scale[scaleIndex]; // C3 = MIDI 48
    const velocity = 30 + (90 * i) / 15; // Linear 30 to 120

    track.addNote({
      midi: midiNote,
      time: i * eighthDuration,
      duration: eighthDuration * 0.9,
      velocity: velocity / 127,
    });
  }

  // Decrescendo: 16 notes descending C5 to C3 with velocity 120 -> 30
  for (let i = 0; i < 16; i++) {
    const noteIndex = 15 - i;
    const octaveOffset = Math.floor(noteIndex / 8) * 12;
    const scaleIndex = noteIndex % 8;
    const midiNote = 48 + octaveOffset + scale[scaleIndex];
    const velocity = 120 - (90 * i) / 15; // Linear 120 to 30

    track.addNote({
      midi: midiNote,
      time: (16 + i) * eighthDuration,
      duration: eighthDuration * 0.9,
      velocity: velocity / 127,
    });
  }

  return {
    name: 'crescendo-decrescendo',
    description: 'Linear crescendo (30->120) then decrescendo (120->30) — exposes non-smooth volume transitions and quantized dynamics steps',
    midi,
  };
}

/**
 * Alternating ff (velocity 110) and pp (velocity 25) notes on every beat.
 * 8 measures of quarter notes on middle C.
 *
 * Exposes: Instruments that cannot handle abrupt dynamic shifts, lagging gain envelopes.
 */
export function generateSubitoDynamics(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Subito Dynamics';

  const quarterDuration = 60 / 120;
  const totalBeats = 8 * 4; // 8 measures of 4/4

  for (let i = 0; i < totalBeats; i++) {
    const velocity = i % 2 === 0 ? 110 : 25;
    track.addNote({
      midi: 60, // Middle C
      time: i * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: velocity / 127,
    });
  }

  return {
    name: 'subito-dynamics',
    description: 'Alternating ff/pp on every beat — exposes instruments that cannot handle abrupt dynamic shifts and lagging gain envelopes',
    midi,
  };
}
