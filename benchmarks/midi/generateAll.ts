#!/usr/bin/env tsx
/**
 * Generate all benchmark MIDI files.
 * Usage: npx tsx benchmarks/midi/generateAll.ts
 * Output: benchmarks/midi/output/*.mid
 */
import { mkdirSync, writeFileSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { Midi } from '@tonejs/midi';
import { ALL_GENERATORS } from './generators/index';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const OUTPUT_DIR = join(__dirname, 'output');
mkdirSync(OUTPUT_DIR, { recursive: true });

console.log(`Generating ${ALL_GENERATORS.length} benchmark MIDI files...`);

for (const entry of ALL_GENERATORS) {
  const filename = `${entry.name}.mid`;
  const filepath = join(OUTPUT_DIR, filename);
  const buffer = Buffer.from(entry.midi.toArray());
  writeFileSync(filepath, buffer);
  console.log(`  ${filename} - ${entry.description}`);
}

console.log(`\nDone. ${ALL_GENERATORS.length} files written to ${OUTPUT_DIR}`);

// Validation: parse each file back to verify valid SMF format
console.log('\nValidating...');
let valid = 0;
let invalid = 0;
for (const entry of ALL_GENERATORS) {
  const filepath = join(OUTPUT_DIR, `${entry.name}.mid`);
  const data = readFileSync(filepath);
  try {
    const parsed = new Midi(data);
    if (parsed.tracks.length > 0 || parsed.header.tempos.length > 0) {
      valid++;
    } else {
      console.error(`  INVALID (no tracks/tempos): ${entry.name}.mid`);
      invalid++;
    }
  } catch (err) {
    console.error(`  PARSE ERROR: ${entry.name}.mid - ${err}`);
    invalid++;
  }
}

console.log(`Validation: ${valid}/${ALL_GENERATORS.length} files valid`);
if (invalid > 0) {
  console.error(`${invalid} file(s) FAILED validation`);
  process.exit(1);
}
