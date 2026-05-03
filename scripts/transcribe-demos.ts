/**
 * Script to transcribe all MIDI files in docs/demo_midi to DemoSong format.
 * Run with: npx tsx scripts/transcribe-demos.ts
 */
import * as fs from 'fs';
import * as path from 'path';
import { transcribeMidi, toComposition, type TranscriptionResult } from '../packages/midi-transcriber/src';
import type { Composition, Pitch, Duration, NoteElement, Tuplet } from '../packages/types/src';

const MIDI_DIR = path.join(__dirname, '../docs/demo_midi');
const OUTPUT_FILE = path.join(__dirname, '../apps/web/src/utils/generatedDemos.ts');

// Convert a pitch to string representation for code generation
function pitchToCode(p: Pitch): string {
  const alterStr = p.alter === 1 ? ', 1' : p.alter === -1 ? ', -1' : '';
  return `{ step: '${p.step}', octave: ${p.octave}${alterStr ? `, alter: ${p.alter}` : ''} }`;
}

// Convert duration to code
function durationToCode(d: Duration): string {
  return `{ numerator: ${d.numerator}, denominator: ${d.denominator} }`;
}

// Convert a NoteElement to DemoElement code
function elementToCode(el: NoteElement, indent: string = '    '): string {
  if (el.type === 'rest') {
    return `${indent}{ pitches: [], duration: ${durationToCode(el.duration)} }`;
  }

  if (el.type === 'note') {
    const note = el as any;
    const parts: string[] = [];
    parts.push(`pitches: [${pitchToCode(note.pitch)}]`);
    parts.push(`duration: ${durationToCode(note.duration)}`);
    if (note.velocity !== undefined) parts.push(`velocity: ${note.velocity}`);
    if (note.dynamic) parts.push(`dynamic: '${note.dynamic}'`);
    if (note.startBeat !== undefined) parts.push(`startBeat: ${note.startBeat.toFixed(4)}`);
    if (note.tieStart) parts.push(`tieStart: true`);
    if (note.tieEnd) parts.push(`tieEnd: true`);
    if (note.articulations?.length) parts.push(`articulations: [${note.articulations.map((a: string) => `'${a}'`).join(', ')}]`);
    return `${indent}{ ${parts.join(', ')} }`;
  }

  if (el.type === 'chord') {
    const chord = el as any;
    const pitchesStr = chord.notes.map((n: any) => pitchToCode(n.pitch)).join(', ');
    const parts: string[] = [];
    parts.push(`pitches: [${pitchesStr}]`);
    parts.push(`duration: ${durationToCode(chord.duration)}`);
    if (chord.velocity !== undefined) parts.push(`velocity: ${chord.velocity}`);
    if (chord.dynamic) parts.push(`dynamic: '${chord.dynamic}'`);
    if (chord.startBeat !== undefined) parts.push(`startBeat: ${chord.startBeat.toFixed(4)}`);
    if (chord.articulations?.length) parts.push(`articulations: [${chord.articulations.map((a: string) => `'${a}'`).join(', ')}]`);
    return `${indent}{ ${parts.join(', ')} }`;
  }

  return `${indent}// Unknown element type`;
}

// Convert tuplet to code
function tupletToCode(tuplet: Tuplet, indent: string = '    '): string {
  const elementsCode = tuplet.elements.map(el => elementToCode(el as NoteElement, indent + '  ')).join(',\n');
  return `${indent}{
${indent}  isTuplet: true,
${indent}  ratio: { actual: ${tuplet.ratio.actual}, normal: ${tuplet.ratio.normal} },
${indent}  elements: [
${elementsCode}
${indent}  ],
${indent}}`;
}

// Generate code for a single demo song
function generateDemoCode(name: string, composition: Composition): string {
  const measures = composition.tracks[0]?.staves[0]?.voices[0]?.measures ?? [];

  const elements: string[] = [];
  for (const measure of measures) {
    for (const el of measure.elements) {
      if (el.type === 'tuplet') {
        elements.push(tupletToCode(el as Tuplet));
      } else {
        elements.push(elementToCode(el as NoteElement));
      }
    }
  }

  const pedalEventsCode = composition.pedalEvents?.length
    ? `  pedalEvents: ${JSON.stringify(composition.pedalEvents)},\n`
    : '';

  const tempoEventsCode = composition.tempoEvents?.length
    ? `  tempoEvents: ${JSON.stringify(composition.tempoEvents)},\n`
    : '';

  return `  ${name}: {
    title: '${composition.title.replace(/'/g, "\\'")}',
    tempo: ${composition.tempo ?? 120},
    timeSignature: { numerator: ${composition.timeSignature.numerator}, denominator: ${composition.timeSignature.denominator} },
    keySignature: { fifths: ${composition.keySignature.fifths}, mode: '${composition.keySignature.mode}' },
${pedalEventsCode}${tempoEventsCode}    elements: [
${elements.join(',\n')}
    ] as DemoItem[],
  }`;
}

// Sanitize filename to valid JS identifier
function sanitizeName(filename: string): string {
  return filename
    .replace(/\.midi?$/i, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .replace(/^(\d)/, '_$1'); // Can't start with number
}

async function main() {
  const files = fs.readdirSync(MIDI_DIR).filter(f => /\.midi?$/i.test(f));

  console.log(`Found ${files.length} MIDI files to transcribe:\n`);

  const demos: { name: string; code: string; title: string }[] = [];

  for (const file of files) {
    const filepath = path.join(MIDI_DIR, file);
    const name = sanitizeName(file);

    console.log(`Transcribing: ${file} -> ${name}`);

    try {
      const buffer = fs.readFileSync(filepath);
      const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

      const result = transcribeMidi(arrayBuffer);
      const composition = toComposition(result, file.replace(/\.midi?$/i, ''));

      const code = generateDemoCode(name, composition);
      demos.push({ name, code, title: composition.title });

      console.log(`  -> ${composition.title}`);
      console.log(`     Tempo: ${composition.tempo}, Time: ${composition.timeSignature.numerator}/${composition.timeSignature.denominator}`);
      console.log(`     Notes: ${result.parsed.notes.length}, Ties: ${result.ties.length}, Tuplets: ${result.tuplets.length}`);
      if (result.warnings.length > 0) {
        console.log(`     Warnings: ${result.warnings.length}`);
      }
      console.log('');
    } catch (err) {
      console.error(`  ERROR: ${err}`);
      console.log('');
    }
  }

  // Generate output file
  // Define each song separately to avoid "union type too complex" TypeScript error
  const output = `/* eslint-disable */
// @ts-nocheck - Auto-generated file with large data structures
/**
 * Auto-generated demo songs from MIDI files.
 * Generated by: npx tsx scripts/transcribe-demos.ts
 * Source: docs/demo_midi/
 *
 * DO NOT EDIT MANUALLY - regenerate from MIDI files instead.
 */
import type { DemoSong, DemoItem } from './demoSongs';

// Individual song exports (defined separately to avoid TypeScript complexity limits)
${demos.map(d => `export const ${d.name}: DemoSong = ${d.code.replace(/^  \w+: /, '').replace(/,\s*$/, '')};`).join('\n\n')}

// Combined export for convenience
export const GENERATED_DEMOS: Record<string, DemoSong> = {
${demos.map(d => `  ${d.name},`).join('\n')}
};
`;

  fs.writeFileSync(OUTPUT_FILE, output);
  console.log(`\nGenerated: ${OUTPUT_FILE}`);
  console.log(`Total songs: ${demos.length}`);
}

main().catch(console.error);
