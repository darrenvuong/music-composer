#!/usr/bin/env npx tsx

/**
 * Calibrate backend instrument gains by rendering each instrument with sfizz
 * and measuring onset loudness (first 1s LUFS) relative to Salamander Grand Piano.
 *
 * Uses a short measurement window (first 1 second) to capture attack-phase
 * loudness. This avoids the full-integrated-LUFS problem where sustaining
 * instruments (strings, brass, pads) accumulate more loudness over time than
 * decaying instruments (piano), causing over-attenuation in a musical mix.
 *
 * Still uses LUFS (perceptually weighted) rather than peak, which correctly
 * handles the Discord GM bank (all peaks normalized to ~0.105 internally).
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

// Import the instrument map from the project
import { BACKEND_INSTRUMENT_MAP } from '../packages/audio-renderer/src/instrumentMapping';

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

/**
 * Per-instrument calibration notes. Most instruments use MIDI 60 (middle C),
 * but some have restricted ranges and need a different note.
 */
const CALIBRATION_NOTE: Record<string, number> = {
  // Percussion with high ranges
  'glockenspiel': 79,       // range 67-97
  'xylophone': 75,          // range 55-97
  'tubular-bells': 68,      // range 60-77
  // Woodwinds with high ranges
  'piccolo': 77,            // range 62+
  'recorder': 78,           // range 65-91
  // Low instruments
  'electric-bass': 36,      // range 26-46
  'timpani': 48,            // range 41-55
  // Instruments where note 60 should work but we use mid-range to be safe
  'harpsichord': 65,        // range 29-84
  'vibraphone': 71,         // range 53-89
  'pipe-organ': 65,         // range 36-96
  'harp': 65,               // range 28-102
  'tenor-saxophone': 66,    // range 44-89
  'bagpipe': 55,            // range 36-81
};

function createCalibrationMidi(midiNote: number = 60): Buffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  const track = midi.addTrack();
  track.addNote({
    midi: midiNote,
    velocity: 80 / 127, // Normalized velocity
    time: 0,
    duration: 4,        // 4 seconds (longer for reliable LUFS integration)
  });
  return Buffer.from(midi.toArray());
}

// ---------------------------------------------------------------------------
// Rendering & LUFS Measurement
// ---------------------------------------------------------------------------

interface RenderResult {
  instrumentId: string;
  lufs: number;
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
      `sfizz_render --sfz "${sfzPath}" --midi "${midiPath}" --wav "${outputPath}" -s 48000`,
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

  // Measure onset loudness: trim to first 1 second, then compute integrated LUFS.
  // Short window captures attack-phase balance without penalizing sustaining instruments.
  // loudnorm JSON is printed to stderr, so redirect 2>&1 to capture it.
  let lufs = -70; // Default for silent/failed measurement
  try {
    const output = execSync(
      `ffmpeg -i "${outputPath}" -af "atrim=end=1,asetpts=N/SR/TB,loudnorm=print_format=json" -f null - 2>&1`,
      { stdio: 'pipe', timeout: 30000 }
    ).toString();
    const lufsMatch = output.match(/"input_i"\s*:\s*"(-?[\d.]+)"/);
    if (lufsMatch) {
      lufs = parseFloat(lufsMatch[1]);
    } else {
      console.error(`  [WARN] Could not parse LUFS for ${instrumentId}`);
    }
  } catch (err: unknown) {
    // ffmpeg may exit non-zero but still print loudnorm data
    if (err && typeof err === 'object' && 'stdout' in err) {
      const stdout = (err as { stdout: Buffer }).stdout.toString();
      const lufsMatch = stdout.match(/"input_i"\s*:\s*"(-?[\d.]+)"/);
      if (lufsMatch) {
        lufs = parseFloat(lufsMatch[1]);
      } else {
        console.error(`  [ERROR] ffmpeg failed for ${instrumentId}`);
      }
    } else {
      console.error(`  [ERROR] ffmpeg failed for ${instrumentId}`);
    }
  }

  // Clean up the WAV file
  fs.unlinkSync(outputPath);

  return { instrumentId, lufs, sfzPath };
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

  console.log('=== Backend Instrument Gain Calibration (1s onset LUFS) ===');
  console.log(`Soundfonts directory: ${soundfontsDir}`);
  console.log(`Mode: ${dryRun ? 'dry-run (no config changes)' : 'live (will update audioConfig.ts)'}`);
  if (instrument) {
    console.log(`Instrument filter: ${instrument}`);
  }
  console.log('');

  // Verify sfizz_render and ffmpeg are available
  try {
    execSync('which sfizz_render', { stdio: 'pipe' });
  } catch {
    console.error('Error: sfizz_render not found in PATH.');
    console.error('Install sfizz or ensure sfizz_render is on your PATH.');
    process.exit(1);
  }

  try {
    execSync('which ffmpeg', { stdio: 'pipe' });
  } catch {
    console.error('Error: ffmpeg not found in PATH.');
    console.error('Install ffmpeg for LUFS measurement.');
    process.exit(1);
  }

  // Create temp directory for MIDI and WAV files
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'calibrate-gains-'));

  // Pre-generate calibration MIDI files (one per unique note)
  const midiCache = new Map<number, string>();
  function getMidiPath(note: number): string {
    let p = midiCache.get(note);
    if (!p) {
      p = path.join(tmpDir, `calibration-note${note}.mid`);
      fs.writeFileSync(p, createCalibrationMidi(note));
      midiCache.set(note, p);
    }
    return p;
  }

  console.log(`Default calibration note: MIDI 60 (middle C), 4s render, 1s measurement window`);
  console.log(`Per-instrument overrides: ${Object.keys(CALIBRATION_NOTE).length} instruments`);
  console.log('');

  // Determine which instruments to process
  const instrumentIds = instrument
    ? [instrument]
    : Object.keys(BACKEND_INSTRUMENT_MAP);

  // Ensure piano is always included as the reference
  if (!instrumentIds.includes('piano')) {
    instrumentIds.unshift('piano');
  }

  // Render each instrument and measure LUFS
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

    const note = CALIBRATION_NOTE[id] || 60;
    const noteLabel = note !== 60 ? ` (note ${note})` : '';
    console.log(`${progress} Rendering ${id}${noteLabel}...`);
    const midiPath = getMidiPath(note);
    const result = renderAndMeasure(id, sfzPath, midiPath, tmpDir);

    if (result) {
      if (result.lufs < -70) {
        console.log(`  LUFS = ${result.lufs.toFixed(1)} [SILENT - SFZ may have sample path issues]`);
      } else {
        console.log(`  LUFS = ${result.lufs.toFixed(1)}`);
      }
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
    cleanup(tmpDir);
    process.exit(1);
  }

  if (pianoResult.lufs < -70) {
    console.error('Error: Salamander piano LUFS is essentially silent. Check if the SFZ and samples are valid.');
    cleanup(tmpDir);
    process.exit(1);
  }

  const pianoLUFS = pianoResult.lufs;
  console.log(`Reference: piano LUFS = ${pianoLUFS.toFixed(1)}`);
  console.log('');

  // Compute gains using dB difference -> linear multiplier
  const gains: Record<string, number> = {};

  console.log('--- Calibrated Gains (1s onset LUFS) ---');
  console.log(`${'Instrument'.padEnd(30)} ${'LUFS'.padStart(8)} ${'dB diff'.padStart(8)} ${'Gain'.padStart(8)}`);
  console.log('-'.repeat(58));

  for (const result of results) {
    let gain: number;
    let dbDiff: number;

    if (result.lufs < -70) {
      // Essentially silent — keep gain=1.0
      gain = 1.0;
      dbDiff = 0;
    } else {
      // Convert LUFS difference to linear gain: 10^((pianoLUFS - instrumentLUFS) / 20)
      dbDiff = pianoLUFS - result.lufs;
      gain = Math.pow(10, dbDiff / 20);
    }

    // Cap extreme gains — anything over 50x suggests a broken render
    if (gain > 50) {
      console.warn(`  WARNING: ${result.instrumentId} gain=${gain.toFixed(2)} capped to 1.0 (likely silent render)`);
      gain = 1.0;
    }
    gains[result.instrumentId] = gain;

    const lufsStr = result.lufs < -70 ? 'silent' : result.lufs.toFixed(1);
    const dbStr = result.lufs < -70 ? 'N/A' : (dbDiff >= 0 ? '+' : '') + dbDiff.toFixed(1);
    const gainStr = gain.toFixed(2);
    const marker = result.instrumentId === 'piano' ? ' (ref)' : '';
    console.log(`${result.instrumentId.padEnd(30)} ${lufsStr.padStart(8)} ${dbStr.padStart(8)} ${gainStr.padStart(8)}${marker}`);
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
  cleanup(tmpDir);
}

function cleanup(tmpDir: string): void {
  try {
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true });
    }
  } catch {
    // Best-effort cleanup
  }
}

main();
