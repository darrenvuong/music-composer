/**
 * Articulation and fast-note stress-test MIDI generators.
 *
 * Tests fast note repetition, sample re-triggering, and
 * rapid alternating pitch patterns.
 */

import { Midi } from '@tonejs/midi';
import type { GeneratorEntry } from './index';

/**
 * 4 measures of trill (alternating C4-D4 as 32nd notes at 120 BPM),
 * then 4 measures of tremolo (alternating C4-E4-G4 as 16th note triplets).
 *
 * Exposes: Fast note repetition, sample re-triggering artifacts.
 */
export function generateTrillsTremolos(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Trills and Tremolos';

  // Section 1: Trill — alternating C4 (60) and D4 (62) as 32nd notes
  const thirtySecondDuration = 60 / 120 / 8;
  const trillNotes = 4 * 4 * 8; // 4 measures * 4 beats * 8 subdivisions = 128 notes

  for (let i = 0; i < trillNotes; i++) {
    track.addNote({
      midi: i % 2 === 0 ? 60 : 62,
      time: i * thirtySecondDuration,
      duration: thirtySecondDuration * 0.9,
      velocity: 0.65,
    });
  }

  // Section 2: Tremolo — alternating C4-E4-G4 as 16th note triplets
  const tremoloStartTime = trillNotes * thirtySecondDuration;
  const tripletSixteenthDuration = (60 / 120) / 6; // 1 beat / 6 = 16th note triplet
  const tremoloNotes = 4 * 4 * 6; // 4 measures * 4 beats * 6 subdivisions = 96 notes
  const tremoloPitches = [60, 64, 67]; // C4, E4, G4

  for (let i = 0; i < tremoloNotes; i++) {
    track.addNote({
      midi: tremoloPitches[i % 3],
      time: tremoloStartTime + i * tripletSixteenthDuration,
      duration: tripletSixteenthDuration * 0.9,
      velocity: 0.65,
    });
  }

  return {
    name: 'trills-tremolos',
    description: '32nd-note trills then 16th-note triplet tremolos — exposes fast note repetition and sample re-triggering artifacts',
    midi,
  };
}

/**
 * Same pitch (C4) repeated 64 times as 32nd notes at 140 BPM.
 * Tests single-note re-triggering at maximum speed.
 *
 * Exposes: Sample playback artifacts when same note triggers before previous decays.
 */
export function generateRapidRepeatedNotes(): GeneratorEntry {
  const midi = new Midi();
  midi.header.setTempo(140);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const track = midi.addTrack();
  track.name = 'Rapid Repeated Notes';

  const thirtySecondDuration = 60 / 140 / 8;

  for (let i = 0; i < 64; i++) {
    track.addNote({
      midi: 60, // C4 every time
      time: i * thirtySecondDuration,
      duration: thirtySecondDuration * 0.9,
      velocity: 0.7,
    });
  }

  return {
    name: 'rapid-repeated-notes',
    description: 'Same pitch (C4) repeated 64 times as 32nd notes at 140 BPM — exposes sample playback artifacts when same note re-triggers before previous decays',
    midi,
  };
}
