/**
 * Tempo change stress-test MIDI generators.
 *
 * Tests handling of gradual and abrupt tempo changes, including
 * accelerando, ritardando, and sudden tempo shifts.
 */

import { Midi } from '@tonejs/midi';
import type { GeneratorEntry } from './index';

/**
 * Starts at 60 BPM, linearly accelerates to 200 BPM over 8 measures.
 * Tempo change events inserted every beat (32 tempo events total).
 * Quarter notes on middle C throughout.
 *
 * Exposes: Tempo interpolation errors, timing drift.
 */
export function generateAccelerando(): GeneratorEntry {
  const midi = new Midi();
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const totalBeats = 32; // 8 measures of 4/4
  const startBpm = 60;
  const endBpm = 200;
  const ppq = midi.header.ppq;

  // Insert tempo change every beat
  let currentTick = 0;
  for (let beat = 0; beat < totalBeats; beat++) {
    const bpm = startBpm + ((endBpm - startBpm) * beat) / (totalBeats - 1);
    midi.header.tempos.push({ ticks: currentTick, bpm });

    if (beat < totalBeats - 1) {
      currentTick += ppq; // Advance by one quarter note in ticks
    }
  }

  // Add notes at each beat position
  const track = midi.addTrack();
  track.name = 'Accelerando';

  for (let beat = 0; beat < totalBeats; beat++) {
    const ticks = beat * ppq;
    // Use ticks-based addNote to avoid time-to-tick conversion issues
    track.addNote({
      midi: 60,
      ticks,
      durationTicks: Math.floor(ppq * 0.9),
      velocity: 0.7,
    });
  }

  return {
    name: 'accelerando',
    description: 'Linear acceleration from 60 to 200 BPM over 8 measures — exposes tempo interpolation errors and timing drift',
    midi,
  };
}

/**
 * Starts at 180 BPM, linearly decelerates to 40 BPM over 8 measures.
 *
 * Exposes: Tempo interpolation errors, plus long-note rendering at very slow tempos.
 */
export function generateRitardando(): GeneratorEntry {
  const midi = new Midi();
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const totalBeats = 32;
  const startBpm = 180;
  const endBpm = 40;
  const ppq = midi.header.ppq;

  let currentTick = 0;
  for (let beat = 0; beat < totalBeats; beat++) {
    const bpm = startBpm + ((endBpm - startBpm) * beat) / (totalBeats - 1);
    midi.header.tempos.push({ ticks: currentTick, bpm });

    if (beat < totalBeats - 1) {
      currentTick += ppq;
    }
  }

  const track = midi.addTrack();
  track.name = 'Ritardando';

  for (let beat = 0; beat < totalBeats; beat++) {
    const ticks = beat * ppq;
    track.addNote({
      midi: 60,
      ticks,
      durationTicks: Math.floor(ppq * 0.9),
      velocity: 0.7,
    });
  }

  return {
    name: 'ritardando',
    description: 'Linear deceleration from 180 to 40 BPM over 8 measures — exposes tempo interpolation errors and long-note rendering at very slow tempos',
    midi,
  };
}

/**
 * Alternates between 60 BPM and 200 BPM every 2 measures (4 cycles).
 * Tempo changes happen at measure boundaries.
 *
 * Exposes: Abrupt tempo handling, note timing alignment after tempo change.
 */
export function generateAbruptTempoShifts(): GeneratorEntry {
  const midi = new Midi();
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });

  const ppq = midi.header.ppq;
  const beatsPerMeasure = 4;
  const measuresPerSection = 2;
  const beatsPerSection = beatsPerMeasure * measuresPerSection;
  const tempos = [60, 200, 60, 200, 60, 200, 60, 200]; // 4 cycles
  const totalSections = tempos.length;

  // Insert tempo changes at section boundaries
  for (let section = 0; section < totalSections; section++) {
    const sectionStartTick = section * beatsPerSection * ppq;
    midi.header.tempos.push({ ticks: sectionStartTick, bpm: tempos[section] });
  }

  const track = midi.addTrack();
  track.name = 'Abrupt Tempo Shifts';

  const totalBeats = totalSections * beatsPerSection;
  for (let beat = 0; beat < totalBeats; beat++) {
    const ticks = beat * ppq;
    track.addNote({
      midi: 60,
      ticks,
      durationTicks: Math.floor(ppq * 0.9),
      velocity: 0.7,
    });
  }

  return {
    name: 'abrupt-tempo-shifts',
    description: 'Alternating 60/200 BPM every 2 measures — exposes abrupt tempo handling and note timing alignment after tempo changes',
    midi,
  };
}
