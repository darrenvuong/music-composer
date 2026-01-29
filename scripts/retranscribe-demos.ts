/**
 * Re-transcribe demo songs from MIDI files.
 * Outputs TypeScript code for demoSongs.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { transcribeMidi, toComposition, midiToPitch, ticksToDuration } from '../packages/midi-transcriber/src';
import type { Pitch, Duration, PedalEvent } from '../packages/types/src';

// MIDI files to transcribe
const MIDI_FILES: { key: string; file: string; title: string }[] = [
  { key: 'interstellar', file: 'zimmer_hans_interstellar_main_theme.mid', title: 'Interstellar - Main Theme' },
  { key: 'youCanBecomeAHero', file: 'You Can Become a Hero - Kenzie Smith Piano.mid', title: 'You Can Become a Hero' },
  { key: 'lilium', file: 'Lilium - Kenzie Smith Piano.mid', title: 'Lilium' },
  { key: 'loneliness', file: 'Loneliness - Kenzie Smith Piano.mid', title: 'Loneliness' },
  { key: 'vogelImKafig', file: 'Vogel im Käfig - Kenzie Smith Piano.mid', title: 'Vogel im Käfig' },
];

const MIDI_DIR = 'docs/demo_midi';

// Format pitch as TypeScript
function formatPitch(p: Pitch): string {
  const alter = p.alter ? `, ${p.alter}` : '';
  return `{ step: '${p.step}', octave: ${p.octave}${alter ? `, alter: ${p.alter}` : ''} }`;
}

// Format duration as TypeScript
function formatDuration(d: Duration): string {
  return `{ numerator: ${d.numerator}, denominator: ${d.denominator} }`;
}

// Format a pedal event
function formatPedalEvent(pe: PedalEvent): string {
  return `{ type: 'pedal', pedalType: '${pe.pedalType}', startBeat: ${pe.startBeat.toFixed(4)}, endBeat: ${pe.endBeat.toFixed(4)} }`;
}

// Generate demo song code
function generateDemoCode(key: string, title: string, result: ReturnType<typeof transcribeMidi>): string {
  const { parsed, timeSignature, keySignature, pedalEvents } = result;
  const { notes, ppq } = parsed;
  const tempo = result.meta.tempo;

  // Group notes into chords (same logic as toComposition)
  const sorted = [...notes].sort((a, b) => {
    if (a.ticks !== b.ticks) return a.ticks - b.ticks;
    return a.midi - b.midi;
  });

  const groups: typeof notes[] = [];
  if (sorted.length > 0) {
    let currentGroup = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const note = sorted[i];
      const lastInGroup = currentGroup[currentGroup.length - 1];
      if (note.ticks - lastInGroup.ticks <= 10) {
        currentGroup.push(note);
      } else {
        groups.push(currentGroup);
        currentGroup = [note];
      }
    }
    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }
  }

  // Generate elements
  const elements: string[] = [];
  for (const group of groups) {
    const startBeat = group[0].ticks / ppq;
    const longestDuration = Math.max(...group.map(n => n.durationTicks));
    const duration = ticksToDuration(longestDuration, ppq);
    const velocity = Math.round(Math.max(...group.map(n => n.velocity)) * 127);

    const pitches = group.map(n => midiToPitch(n.midi));

    if (pitches.length === 1) {
      // Single note
      elements.push(`    { pitches: [${formatPitch(pitches[0])}], duration: ${formatDuration(duration)}, velocity: ${velocity}, startBeat: ${startBeat.toFixed(4)} },`);
    } else {
      // Chord
      const pitchStr = pitches.map(p => formatPitch(p)).join(', ');
      elements.push(`    { pitches: [${pitchStr}], duration: ${formatDuration(duration)}, velocity: ${velocity}, startBeat: ${startBeat.toFixed(4)} },`);
    }
  }

  // Generate pedal events if present
  let pedalCode = '';
  if (pedalEvents.length > 0) {
    const pedalStr = pedalEvents.map(pe => `    ${formatPedalEvent(pe)},`).join('\n');
    pedalCode = `\n  pedalEvents: [\n${pedalStr}\n  ],`;
  }

  return `
// ${title}
export const ${key}: DemoSong = {
  title: '${title}',
  tempo: ${tempo},
  timeSignature: { numerator: ${timeSignature.numerator}, denominator: ${timeSignature.denominator} },
  keySignature: { fifths: ${keySignature?.fifths ?? 0}, mode: '${keySignature?.mode ?? 'major'}' },${pedalCode}
  elements: [
${elements.join('\n')}
  ],
};
`;
}

// Main
async function main() {
  console.log('Re-transcribing demo songs from MIDI files...\n');

  const demos: string[] = [];

  for (const { key, file, title } of MIDI_FILES) {
    const filePath = path.join(MIDI_DIR, file);

    if (!fs.existsSync(filePath)) {
      console.warn(`WARNING: ${file} not found, skipping`);
      continue;
    }

    console.log(`Transcribing: ${file}`);
    const buffer = fs.readFileSync(filePath);
    const result = transcribeMidi(buffer);

    console.log(`  - Notes: ${result.parsed.notes.length}`);
    console.log(`  - Tempo: ${result.meta.tempo} BPM`);
    console.log(`  - Time: ${result.timeSignature.numerator}/${result.timeSignature.denominator}`);
    console.log(`  - Pedal events: ${result.pedalEvents.length}`);

    const code = generateDemoCode(key, title, result);
    demos.push(code);
  }

  // Generate full file
  const header = `import type { Pitch, Duration, Dynamic, ArticulationType, PedalEvent, GraceNote } from 'types';

// Element can be a single note or a chord (multiple pitches)
export interface DemoElement {
  pitches: Pitch[];  // Single pitch for note, multiple for chord
  duration: Duration;
  velocity?: number;  // MIDI 0-127
  dynamic?: Dynamic;  // Visual marking
  articulations?: ArticulationType[];  // Stacking allowed
  startBeat?: number;  // Absolute start time in beats (for MIDI timing)
  tieStart?: boolean;  // Start of a tie to next note
  tieEnd?: boolean;    // End of a tie from previous note
  graceNotes?: GraceNote[];  // Grace notes preceding this note
  isTuplet?: false;    // Discriminator for non-tuplet elements
}

// Tuplet element containing grouped notes
export interface DemoTuplet {
  isTuplet: true;
  ratio: { actual: number; normal: number };  // e.g., { actual: 3, normal: 2 } for triplet
  elements: DemoElement[];
}

// Union type for all demo elements
export type DemoItem = DemoElement | DemoTuplet;

// Demo song structure
export interface DemoSong {
  title: string;
  tempo: number;
  timeSignature: { numerator: number; denominator: number };
  keySignature: { fifths: number; mode: 'major' | 'minor' };
  pedalEvents?: PedalEvent[];
  elements: DemoItem[];
}
`;

  // Keep existing helper demos (Happy Birthday, Feature Test)
  const existingDemos = `
// ============================================
// MANUALLY CREATED DEMOS (not from MIDI)
// ============================================

// Helper to create single notes
const n = (step: Pitch['step'], octave: number, dur: number = 4, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: dur },
});

// Half note
const h = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: 2 },
});

// Whole note
const w = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: 1 },
});

// Eighth note
const e = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 1, denominator: 8 },
});

// Dotted quarter
const dq = (step: Pitch['step'], octave: number, alter: Pitch['alter'] = 0): DemoElement => ({
  pitches: [{ step, octave, alter }],
  duration: { numerator: 3, denominator: 8 },
});

// Velocity wrapper
const vel = (v: number, el: DemoElement): DemoElement => ({ ...el, velocity: v });

// Dynamic wrapper
const dyn = (d: Dynamic, el: DemoElement): DemoElement => ({ ...el, dynamic: d });

// Articulation wrapper
const art = (a: ArticulationType[], el: DemoElement): DemoElement => ({ ...el, articulations: a });

// Grace note helper
const grace = (graces: [Pitch['step'], number, boolean?][], el: DemoElement): DemoElement => ({
  ...el,
  graceNotes: graces.map(([step, octave, slash = false]) => ({
    pitch: { step, octave },
    slash,
  })),
});

// Triplet helper
const triplet = (elements: DemoElement[]): DemoTuplet => ({
  isTuplet: true,
  ratio: { actual: 3, normal: 2 },
  elements,
});

// Chord helper
const chord = (pitches: [Pitch['step'], number, Pitch['alter']?][], dur: number = 4): DemoElement => ({
  pitches: pitches.map(([step, octave, alter = 0]) => ({ step, octave, alter })),
  duration: { numerator: 1, denominator: dur },
});

// Happy Birthday (manually created)
export const happyBirthday: DemoSong = {
  title: 'Happy Birthday',
  tempo: 120,
  timeSignature: { numerator: 3, denominator: 4 },
  keySignature: { fifths: 0, mode: 'major' },
  elements: [
    dq('C', 4), e('C', 4), n('D', 4), n('C', 4), n('F', 4), h('E', 4),
    dq('C', 4), e('C', 4), n('D', 4), n('C', 4), n('G', 4), h('F', 4),
    dq('C', 4), e('C', 4), n('C', 5), n('A', 4), n('F', 4), n('E', 4), n('D', 4),
    dq('B', 4, -1), e('B', 4, -1), n('A', 4), n('F', 4), n('G', 4), h('F', 4),
  ],
};

// Feature Test (manually created - tests various music features)
export const featureTest: DemoSong = {
  title: 'Feature Test',
  tempo: 100,
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: { fifths: 2, mode: 'major' },
  elements: [
    // Dynamics test
    dyn('pp', n('C', 4)),
    dyn('p', n('D', 4)),
    dyn('mp', n('E', 4)),
    dyn('mf', n('F', 4)),
    dyn('f', n('G', 4)),
    dyn('ff', n('A', 4)),
    dyn('fff', n('B', 4)),
    n('C', 5),

    // Articulations test
    art(['staccato'], n('C', 4)),
    art(['accent'], n('D', 4)),
    art(['tenuto'], n('E', 4)),
    art(['marcato'], n('F', 4)),
    n('G', 4),
    n('A', 4),
    n('B', 4),
    n('C', 5),

    // Grace notes
    grace([['D', 4]], n('C', 4)),
    grace([['E', 4], ['D', 4]], n('C', 4)),
    n('D', 4),
    n('E', 4),
    n('F', 4),
    n('G', 4),
    n('A', 4),
    n('B', 4),

    // Triplets
    triplet([e('C', 4), e('D', 4), e('E', 4)]),
    triplet([e('F', 4), e('G', 4), e('A', 4)]),
    h('B', 4),
    h('C', 5),

    // Chords
    chord([['C', 4], ['E', 4], ['G', 4]]),
    chord([['D', 4], ['F', 4], ['A', 4]]),
    chord([['E', 4], ['G', 4], ['B', 4]]),
    chord([['F', 4], ['A', 4], ['C', 5]]),
  ],
};
`;

  const midiSection = `
// ============================================
// MIDI-TRANSCRIBED DEMOS
// ============================================
${demos.join('\n')}
`;

  const exports = `
// ============================================
// EXPORTS
// ============================================

export const DEMO_SONGS = {
  happyBirthday,
  featureTest,
  interstellar,
  youCanBecomeAHero,
  lilium,
  loneliness,
  vogelImKafig,
};
`;

  const fullFile = header + existingDemos + midiSection + exports;

  // Write to file
  const outPath = 'apps/web/src/utils/demoSongs.ts';
  fs.writeFileSync(outPath, fullFile);
  console.log(`\nWrote ${outPath}`);
  console.log(`Total size: ${(fullFile.length / 1024).toFixed(1)} KB`);
}

main().catch(console.error);
