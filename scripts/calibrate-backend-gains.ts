#!/usr/bin/env npx tsx

/**
 * Calibrate backend instrument gains by rendering each instrument with sfizz
 * and measuring peak levels relative to Salamander Grand Piano.
 *
 * Usage:
 *   npx tsx scripts/calibrate-backend-gains.ts --soundfonts-dir /path/to/soundfonts
 *   npx tsx scripts/calibrate-backend-gains.ts --soundfonts-dir /path/to/soundfonts --dry-run
 *   npx tsx scripts/calibrate-backend-gains.ts --soundfonts-dir /path/to/soundfonts --instrument piano
 */

import { Midi } from '@tonejs/midi';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// Import the instrument map and wav parser from the project
import { BACKEND_INSTRUMENT_MAP } from '../packages/audio-renderer/src/instrumentMapping';
import { parseWav } from '../packages/audio-renderer/src/wavParser';

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

interface CliArgs {
  soundfontsDir: string;
  dryRun: boolean;
  instrument: string | null;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let soundfontsDir = '';
  let dryRun = false;
  let instrument: string | null = null;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--soundfonts-dir':
        soundfontsDir = args[++i];
        break;
      case '--dry-run':
        dryRun = true;
        break;
      case '--instrument':
        instrument = args[++i];
        break;
      default:
        console.error(`Unknown argument: ${args[i]}`);
        console.error(
          'Usage: npx tsx scripts/calibrate-backend-gains.ts --soundfonts-dir <path> [--dry-run] [--instrument <id>]'
        );
        process.exit(1);
    }
  }

  if (!soundfontsDir) {
    console.error('Error: --soundfonts-dir is required');
    console.error(
      'Usage: npx tsx scripts/calibrate-backend-gains.ts --soundfonts-dir <path> [--dry-run] [--instrument <id>]'
    );
    process.exit(1);
  }

  if (!fs.existsSync(soundfontsDir)) {
    console.error(`Error: soundfonts directory does not exist: ${soundfontsDir}`);
    process.exit(1);
  }

  if (instrument && !BACKEND_INSTRUMENT_MAP[instrument]) {
    console.error(`Error: unknown instrument "${instrument}"`);
    console.error('Valid instruments:', Object.keys(BACKEND_INSTRUMENT_MAP).join(', '));
    process.exit(1);
  }

  return { soundfontsDir: path.resolve(soundfontsDir), dryRun, instrument };
}

// ---------------------------------------------------------------------------
// MIDI Generation
// ---------------------------------------------------------------------------

function createCalibrationMidi(): Buffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  const track = midi.addTrack();
  track.addNote({
    midi: 60,           // Middle C
    velocity: 80 / 127, // Normalized velocity
    time: 0,
    duration: 2,        // 2 seconds
  });
  return Buffer.from(midi.toArray());
}

// ---------------------------------------------------------------------------
// Rendering & Peak Measurement
// ---------------------------------------------------------------------------

interface RenderResult {
  instrumentId: string;
  peak: number;
  sfzPath: string;
}

function renderAndMeasure(
  instrumentId: string,
  sfzPath: string,
  midiPath: string,
  tmpDir: string
): RenderResult | null {
  const outputPath = path.join(tmpDir, `${instrumentId}.wav`);

  try {
    execSync(
      `sfizz_render --sfz "${sfzPath}" --midi "${midiPath}" --wav "${outputPath}" --sample-rate 48000`,
      { stdio: 'pipe', timeout: 30000 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`  [ERROR] sfizz_render failed for ${instrumentId}: ${message}`);
    return null;
  }

  if (!fs.existsSync(outputPath)) {
    console.error(`  [ERROR] Output WAV not created for ${instrumentId}`);
    return null;
  }

  const wavBuffer = fs.readFileSync(outputPath);
  const wavData = parseWav(wavBuffer);

  // Compute linear peak across all channels
  let peak = 0;
  for (const channel of wavData.channels) {
    for (let i = 0; i < channel.length; i++) {
      const abs = Math.abs(channel[i]);
      if (abs > peak) {
        peak = abs;
      }
    }
  }

  // Clean up the WAV file
  fs.unlinkSync(outputPath);

  return { instrumentId, peak, sfzPath };
}

// ---------------------------------------------------------------------------
// Config Writer
// ---------------------------------------------------------------------------

function writeGainsToConfig(gains: Record<string, number>): void {
  const configPath = path.resolve(__dirname, '../packages/audio-renderer/src/audioConfig.ts');
  let content = fs.readFileSync(configPath, 'utf-8');

  for (const [instrumentId, gain] of Object.entries(gains)) {
    // Match the specific line in BACKEND_INSTRUMENT_GAIN
    const regex = new RegExp(`('${instrumentId}':\\s*)[\\d.]+`);
    content = content.replace(regex, `$1${gain.toFixed(2)}`);
  }

  fs.writeFileSync(configPath, content);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const { soundfontsDir, dryRun, instrument } = parseArgs();

  console.log('=== Backend Instrument Gain Calibration ===');
  console.log(`Soundfonts directory: ${soundfontsDir}`);
  console.log(`Mode: ${dryRun ? 'dry-run (no config changes)' : 'live (will update audioConfig.ts)'}`);
  if (instrument) {
    console.log(`Instrument filter: ${instrument}`);
  }
  console.log('');

  // Verify sfizz_render is available
  try {
    execSync('which sfizz_render', { stdio: 'pipe' });
  } catch {
    console.error('Error: sfizz_render not found in PATH.');
    console.error('Install sfizz or ensure sfizz_render is on your PATH.');
    process.exit(1);
  }

  // Create temp directory for MIDI and WAV files
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'calibrate-gains-'));

  // Write calibration MIDI file
  const midiPath = path.join(tmpDir, 'calibration.mid');
  fs.writeFileSync(midiPath, createCalibrationMidi());
  console.log(`Calibration MIDI: ${midiPath}`);
  console.log('');

  // Determine which instruments to process
  const instrumentIds = instrument
    ? [instrument]
    : Object.keys(BACKEND_INSTRUMENT_MAP);

  // Ensure piano is always included as the reference
  if (!instrumentIds.includes('piano')) {
    instrumentIds.unshift('piano');
  }

  // Render each instrument and collect peaks
  const results: RenderResult[] = [];
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < instrumentIds.length; i++) {
    const id = instrumentIds[i];
    const mapping = BACKEND_INSTRUMENT_MAP[id];
    const sfzPath = path.join(soundfontsDir, mapping.sfzRelativePath);

    const progress = `[${i + 1}/${instrumentIds.length}]`;

    if (!fs.existsSync(sfzPath)) {
      console.log(`${progress} SKIP ${id} -- SFZ not found: ${mapping.sfzRelativePath}`);
      skipped++;
      continue;
    }

    console.log(`${progress} Rendering ${id}...`);
    const result = renderAndMeasure(id, sfzPath, midiPath, tmpDir);

    if (result) {
      console.log(`  peak = ${result.peak.toFixed(6)}`);
      results.push(result);
    } else {
      failed++;
    }
  }

  console.log('');

  // Find the piano (reference) result
  const pianoResult = results.find((r) => r.instrumentId === 'piano');
  if (!pianoResult) {
    console.error('Error: Salamander piano render failed or was skipped. Cannot compute relative gains.');
    cleanup(tmpDir, midiPath);
    process.exit(1);
  }

  if (pianoResult.peak === 0) {
    console.error('Error: Salamander piano peak is 0. Check if the SFZ and samples are valid.');
    cleanup(tmpDir, midiPath);
    process.exit(1);
  }

  const salamanderPeak = pianoResult.peak;
  console.log(`Reference: piano peak = ${salamanderPeak.toFixed(6)}`);
  console.log('');

  // Compute gains
  const gains: Record<string, number> = {};

  console.log('--- Calibrated Gains ---');
  console.log(`${'Instrument'.padEnd(30)} ${'Peak'.padStart(10)} ${'Gain'.padStart(8)}`);
  console.log('-'.repeat(50));

  for (const result of results) {
    const gain = result.peak > 0
      ? salamanderPeak / result.peak
      : 1.0;
    gains[result.instrumentId] = gain;

    const peakStr = result.peak.toFixed(6);
    const gainStr = gain.toFixed(2);
    const marker = result.instrumentId === 'piano' ? ' (ref)' : '';
    console.log(`${result.instrumentId.padEnd(30)} ${peakStr.padStart(10)} ${gainStr.padStart(8)}${marker}`);
  }

  console.log('');
  console.log(`Total: ${results.length} measured, ${skipped} skipped (SFZ not found), ${failed} failed`);

  // Write gains to config
  if (!dryRun) {
    writeGainsToConfig(gains);
    const configPath = path.resolve(__dirname, '../packages/audio-renderer/src/audioConfig.ts');
    console.log(`\nGains written to ${configPath}`);
  } else {
    console.log('\n[DRY RUN] No changes written to audioConfig.ts');
  }

  // Cleanup
  cleanup(tmpDir, midiPath);
}

function cleanup(tmpDir: string, midiPath: string): void {
  try {
    if (fs.existsSync(midiPath)) {
      fs.unlinkSync(midiPath);
    }
    if (fs.existsSync(tmpDir)) {
      fs.rmdirSync(tmpDir);
    }
  } catch {
    // Best-effort cleanup
  }
}

main();
