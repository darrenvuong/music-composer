/**
 * Edge case MIDI generators.
 *
 * Tests silence handling, extreme register coverage,
 * and maximum velocity behavior.
 */

import { Midi } from '@tonejs/midi';
import type { GeneratorEntry } from './index';

/**
 * Pattern: 2 beats of notes, 4 beats of silence, 2 beats of notes,
 * 8 beats of silence, 2 beats of notes.
 * Tests correct handling of rests and empty measures.
 *
 * Exposes: Incorrect silence handling, timing drift after gaps.
 */
export function generateSilenceGaps(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Silence Gaps';

  const quarterDuration = 60 / 120;

  // Segment 1: 2 beats of notes (beats 0-1)
  for (let i = 0; i < 2; i++) {
    track.addNote({
      midi: 60 + i * 4, // C4, E4
      time: i * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: 0.7,
    });
  }

  // 4 beats of silence (beats 2-5)

  // Segment 2: 2 beats of notes (beats 6-7)
  for (let i = 0; i < 2; i++) {
    track.addNote({
      midi: 67 + i * 5, // G4, C5
      time: (6 + i) * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: 0.7,
    });
  }

  // 8 beats of silence (beats 8-15)

  // Segment 3: 2 beats of notes (beats 16-17)
  for (let i = 0; i < 2; i++) {
    track.addNote({
      midi: 72 + i * 4, // C5, E5
      time: (16 + i) * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: 0.7,
    });
  }

  return {
    name: 'silence-gaps',
    description: 'Notes with 4-beat and 8-beat silence gaps — exposes incorrect silence handling and timing drift after gaps',
    midi,
  };
}

/**
 * Notes at MIDI extremes: A0 (MIDI 21), C1 (24), C2 (36), then middle C (60),
 * then C7 (96), C8 (108), G9 (127). Each note held for 2 beats.
 *
 * Exposes: Missing samples at extreme high/low registers, pitch accuracy at limits.
 */
export function generateExtremeRegisters(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(100);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Extreme Registers';

  const quarterDuration = 60 / 100;
  const holdDuration = 2 * quarterDuration;

  const notes = [21, 24, 36, 60, 96, 108, 127]; // A0, C1, C2, C4, C7, C8, G9

  for (let i = 0; i < notes.length; i++) {
    track.addNote({
      midi: notes[i],
      time: i * holdDuration,
      duration: holdDuration * 0.95,
      velocity: 0.7,
    });
  }

  return {
    name: 'extreme-registers',
    description: 'Notes from A0 (MIDI 21) to G9 (MIDI 127) — exposes missing samples at extreme registers and pitch accuracy at limits',
    midi,
  };
}

/**
 * All notes at velocity 127 (fff). 16 quarter notes on a chromatic scale from C4 to D#5.
 * Tests the maximum output level without clipping.
 *
 * Exposes: Clipping, distortion at maximum velocity.
 */
export function generateMaxVelocity(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Max Velocity';

  const quarterDuration = 60 / 120;

  // 16 chromatic notes from C4 (60) to D#5 (75)
  for (let i = 0; i < 16; i++) {
    track.addNote({
      midi: 60 + i,
      time: i * quarterDuration,
      duration: quarterDuration * 0.9,
      velocity: 1.0, // Maximum = 127
    });
  }

  return {
    name: 'max-velocity',
    description: 'All notes at maximum velocity (127/fff) — exposes clipping and distortion at maximum output level',
    midi,
  };
}
