#!/usr/bin/env npx tsx

/**
 * Per-instrument audio quality analysis.
 *
 * Renders each backend instrument through sfizz and ranks them by
 * quality metrics: noisiest (spectral flatness), weakest attacks
 * (crest factor), lowest quality (HNR), etc.
 *
 * Usage:
 *   npx tsx scripts/analyze-instruments.ts --soundfonts-dir /path/to/soundfonts
 *   npx tsx scripts/analyze-instruments.ts --soundfonts-dir /path/to/soundfonts --output-dir ./instrument-analysis
 *   npx tsx scripts/analyze-instruments.ts --soundfonts-dir /path/to/soundfonts --instrument piano
 */

import { Midi } from '@tonejs/midi';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

import { BACKEND_INSTRUMENT_MAP } from '../packages/audio-renderer/src/instrumentMapping';
import {
  analyzeAudio,
  metricsToJson,
  type AudioMetrics,
} from '../packages/audio-renderer/src';

// Per-instrument calibration notes (same as calibrate-backend-gains.ts)
const CALIBRATION_NOTE: Record<string, number> = {
  'glockenspiel': 79, 'xylophone': 75, 'tubular-bells': 68,
  'piccolo': 77, 'recorder': 78,
  'electric-bass': 36, 'timpani': 48,
  'harpsichord': 65, 'vibraphone': 71, 'pipe-organ': 65,
  'harp': 65, 'tenor-saxophone': 66, 'bagpipe': 55,
};

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface CliArgs {
  soundfontsDir: string;
  outputDir: string;
  instrument: string | null;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let soundfontsDir = '';
  let outputDir = './instrument-analysis';
  let instrument: string | null = null;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--soundfonts-dir':
        soundfontsDir = args[++i];
        break;
      case '--output-dir':
        outputDir = args[++i];
        break;
      case '--instrument':
        instrument = args[++i];
        break;
      case '--help':
        console.log(`
Usage: npx tsx scripts/analyze-instruments.ts [options]

Options:
  --soundfonts-dir <path>   Path to soundfonts directory (required)
  --output-dir <path>       Output directory (default: ./instrument-analysis)
  --instrument <id>         Analyze only this instrument
  --help                    Show this help
        `);
        process.exit(0);
      default:
        console.error(`Unknown argument: ${args[i]}`);
        process.exit(1);
    }
  }

  if (!soundfontsDir) {
    console.error('Error: --soundfonts-dir is required');
    process.exit(1);
  }

  if (!fs.existsSync(soundfontsDir)) {
    console.error(`Error: soundfonts directory not found: ${soundfontsDir}`);
    process.exit(1);
  }

  if (instrument && !BACKEND_INSTRUMENT_MAP[instrument]) {
    console.error(`Error: unknown instrument "${instrument}"`);
    console.error('Valid:', Object.keys(BACKEND_INSTRUMENT_MAP).join(', '));
    process.exit(1);
  }

  return { soundfontsDir: path.resolve(soundfontsDir), outputDir: path.resolve(outputDir), instrument };
}

// ---------------------------------------------------------------------------
// MIDI + Rendering
// ---------------------------------------------------------------------------

function createTestMidi(midiNote: number, durationSec: number = 4): Buffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  const track = midi.addTrack();
  track.addNote({
    midi: midiNote,
    velocity: 80 / 127,
    time: 0,
    duration: durationSec,
  });
  return Buffer.from(midi.toArray());
}

function renderInstrument(
  instrumentId: string,
  sfzPath: string,
  midiPath: string,
  tmpDir: string,
): Buffer | null {
  const outputPath = path.join(tmpDir, `${instrumentId}.wav`);
  try {
    execSync(
      `sfizz_render --sfz "${sfzPath}" --midi "${midiPath}" --wav "${outputPath}" -s 48000`,
      { stdio: 'pipe', timeout: 30000 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  [ERROR] sfizz_render failed: ${msg}`);
    return null;
  }

  if (!fs.existsSync(outputPath)) return null;
  const buf = fs.readFileSync(outputPath);
  fs.unlinkSync(outputPath);
  return buf;
}

// ---------------------------------------------------------------------------
// Ranking tables
// ---------------------------------------------------------------------------

interface InstrumentResult {
  id: string;
  metrics: AudioMetrics;
}

function printRanking(
  title: string,
  results: InstrumentResult[],
  key: keyof AudioMetrics,
  ascending: boolean,
  formatter: (v: number) => string,
  limit: number = 15,
): void {
  const valid = results.filter((r) => {
    const v = r.metrics[key];
    return typeof v === 'number' && isFinite(v);
  });

  valid.sort((a, b) => {
    const va = a.metrics[key] as number;
    const vb = b.metrics[key] as number;
    return ascending ? va - vb : vb - va;
  });

  console.log(`\n--- ${title} ---`);
  console.log(`${'#'.padStart(3)} ${'Instrument'.padEnd(30)} ${key as string}`);
  console.log('-'.repeat(55));

  const shown = valid.slice(0, limit);
  for (let i = 0; i < shown.length; i++) {
    const r = shown[i];
    const v = r.metrics[key] as number;
    console.log(`${String(i + 1).padStart(3)} ${r.id.padEnd(30)} ${formatter(v)}`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { soundfontsDir, outputDir, instrument } = parseArgs();

  try {
    execSync('which sfizz_render', { stdio: 'pipe' });
    execSync('which ffmpeg', { stdio: 'pipe' });
  } catch {
    console.error('Error: sfizz_render and ffmpeg must be in PATH');
    process.exit(1);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'analyze-instruments-'));
  const instrumentIds = instrument
    ? [instrument]
    : Object.keys(BACKEND_INSTRUMENT_MAP);

  console.log('=== Per-Instrument Audio Quality Analysis ===');
  console.log(`Soundfonts: ${soundfontsDir}`);
  console.log(`Instruments: ${instrumentIds.length}`);
  console.log('');

  const results: InstrumentResult[] = [];
  let skipped = 0;
  let failed = 0;

  // Pre-generate MIDI files
  const midiCache = new Map<number, string>();
  function getMidiPath(note: number): string {
    let p = midiCache.get(note);
    if (!p) {
      p = path.join(tmpDir, `test-note${note}.mid`);
      fs.writeFileSync(p, createTestMidi(note));
      midiCache.set(note, p);
    }
    return p;
  }

  for (let i = 0; i < instrumentIds.length; i++) {
    const id = instrumentIds[i];
    const mapping = BACKEND_INSTRUMENT_MAP[id];
    const sfzPath = path.join(soundfontsDir, mapping.sfzRelativePath);
    const progress = `[${i + 1}/${instrumentIds.length}]`;

    if (!fs.existsSync(sfzPath)) {
      console.log(`${progress} SKIP ${id} — SFZ not found`);
      skipped++;
      continue;
    }

    const note = CALIBRATION_NOTE[id] || 60;
    console.log(`${progress} Analyzing ${id}...`);
    const midiPath = getMidiPath(note);
    const wavBuffer = renderInstrument(id, sfzPath, midiPath, tmpDir);

    if (!wavBuffer || wavBuffer.length < 100) {
      console.log(`  SKIP — empty render`);
      failed++;
      continue;
    }

    try {
      const metrics = analyzeAudio(wavBuffer);
      results.push({ id, metrics });
      console.log(`  LUFS=${metrics.integratedLufs?.toFixed(1)} crest=${metrics.crestFactor?.toFixed(1)} flatness=${metrics.spectralFlatness?.toFixed(3)} HNR=${metrics.harmonicToNoiseRatio?.toFixed(1)}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  [ERROR] Analysis failed: ${msg}`);
      failed++;
    }
  }

  // Cleanup temp
  try { fs.rmSync(tmpDir, { recursive: true }); } catch {}

  console.log(`\n${results.length} analyzed, ${skipped} skipped, ${failed} failed`);

  // Print ranked tables
  if (results.length > 0) {
    printRanking('Noisiest (highest spectral flatness)', results, 'spectralFlatness', false, (v) => v.toFixed(4));
    printRanking('Weakest Attacks (lowest crest factor)', results, 'crestFactor', true, (v) => v.toFixed(2));
    printRanking('Lowest Quality (lowest HNR)', results, 'harmonicToNoiseRatio', true, (v) => `${v.toFixed(1)} dB`);
    printRanking('Dullest (lowest spectral centroid)', results, 'spectralCentroid', true, (v) => `${v.toFixed(0)} Hz`);
    printRanking('Brightest (highest spectral centroid)', results, 'spectralCentroid', false, (v) => `${v.toFixed(0)} Hz`);
    printRanking('Most Dynamic (highest crest factor)', results, 'crestFactor', false, (v) => v.toFixed(2));
    printRanking('Loudest (highest LUFS)', results, 'integratedLufs', false, (v) => `${v.toFixed(1)} LUFS`);
    printRanking('Quietest (lowest LUFS)', results, 'integratedLufs', true, (v) => `${v.toFixed(1)} LUFS`);
  }

  // Save full results
  fs.mkdirSync(outputDir, { recursive: true });
  for (const r of results) {
    fs.writeFileSync(
      path.join(outputDir, `${r.id}.json`),
      metricsToJson(r.metrics),
    );
  }

  // Save summary
  const summary = results.map((r) => ({
    instrument: r.id,
    lufs: r.metrics.integratedLufs,
    crestFactor: r.metrics.crestFactor,
    spectralFlatness: r.metrics.spectralFlatness,
    spectralCentroid: r.metrics.spectralCentroid,
    harmonicToNoiseRatio: r.metrics.harmonicToNoiseRatio,
    dynamicRange: r.metrics.dynamicRange,
    clippingPercent: r.metrics.clippingPercent,
  }));

  fs.writeFileSync(
    path.join(outputDir, 'summary.json'),
    JSON.stringify(summary, null, 2),
  );

  console.log(`\nFull metrics: ${outputDir}`);
  console.log(`Summary: ${path.join(outputDir, 'summary.json')}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
