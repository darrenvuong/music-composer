#!/usr/bin/env npx tsx

/**
 * Render arbitrary MIDI files through the backend audio pipeline and analyze.
 *
 * Accepts MIDI file paths, parses them into Composition objects via
 * midi-transcriber, renders through the full 9-stage backend pipeline,
 * and produces per-composition metrics + a consolidated tuning report.
 *
 * Usage:
 *   npx tsx scripts/render-midi-files.ts --soundfonts-dir /path/to/soundfonts --midi file1.mid file2.mid
 *   npx tsx scripts/render-midi-files.ts --soundfonts-dir /path/to/soundfonts --midi *.mid --output-dir ./renders --json
 *   npx tsx scripts/render-midi-files.ts --soundfonts-dir /path/to/soundfonts --midi *.mid --baseline ./previous-run
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { renderWithPipeline, saveRenderOutput, STAGE_NAMES } from './lib/renderHelpers';
import {
  extractSummary,
  computeAggregates,
  generateSuggestions,
  checkConvergence,
  formatTextReport,
  TARGET_RANGES,
  type TuningReport,
  type CompositionMetricsSummary,
} from './lib/tuningSuggestions';
import { transcribeMidi } from '../packages/midi-transcriber/src/transcriber';
import { toComposition } from '../packages/midi-transcriber/src/toComposition';
import { analyzeAudio, type AudioMetrics } from '../packages/audio-renderer/src/audioMetrics';

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

interface CliArgs {
  soundfontsDir: string;
  midiFiles: string[];
  outputDir: string;
  intermediates: boolean;
  json: boolean;
  baseline: string | null;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let soundfontsDir = '';
  let outputDir = './midi-renders';
  let intermediates = false;
  let json = false;
  let baseline: string | null = null;
  const midiFiles: string[] = [];

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--soundfonts-dir':
        soundfontsDir = args[++i];
        break;
      case '--output-dir':
        outputDir = args[++i];
        break;
      case '--intermediates':
        intermediates = true;
        break;
      case '--json':
        json = true;
        break;
      case '--baseline':
        baseline = args[++i];
        break;
      case '--midi':
        // Collect all following args until next flag
        while (i + 1 < args.length && !args[i + 1].startsWith('--')) {
          midiFiles.push(args[++i]);
        }
        break;
      case '--help':
        printUsage();
        process.exit(0);
      default:
        console.error(`Unknown argument: ${args[i]}`);
        printUsage();
        process.exit(1);
    }
  }

  if (!soundfontsDir) {
    console.error('Error: --soundfonts-dir is required');
    printUsage();
    process.exit(1);
  }

  if (!fs.existsSync(soundfontsDir)) {
    console.error(`Error: soundfonts directory does not exist: ${soundfontsDir}`);
    process.exit(1);
  }

  if (midiFiles.length === 0) {
    console.error('Error: --midi requires at least one MIDI file');
    printUsage();
    process.exit(1);
  }

  // Validate all MIDI files exist
  for (const f of midiFiles) {
    if (!fs.existsSync(f)) {
      console.error(`Error: MIDI file not found: ${f}`);
      process.exit(1);
    }
  }

  return {
    soundfontsDir: path.resolve(soundfontsDir),
    midiFiles: midiFiles.map(f => path.resolve(f)),
    outputDir: path.resolve(outputDir),
    intermediates,
    json,
    baseline: baseline ? path.resolve(baseline) : null,
  };
}

function printUsage(): void {
  console.log(`
Usage: npx tsx scripts/render-midi-files.ts [options]

Options:
  --soundfonts-dir <path>   Path to soundfonts directory (required)
  --midi <files...>         MIDI files to render (required, 1 or more)
  --output-dir <path>       Output directory (default: ./midi-renders)
  --intermediates           Save WAV+metrics at each pipeline stage
  --json                    Output machine-readable JSON report
  --baseline <path>         Previous render directory for A/B comparison
  --help                    Show this help

Examples:
  npx tsx scripts/render-midi-files.ts --soundfonts-dir ./soundfonts --midi song1.mid song2.mid
  npx tsx scripts/render-midi-files.ts --soundfonts-dir ./soundfonts --midi *.mid --json --output-dir ./run-1
  npx tsx scripts/render-midi-files.ts --soundfonts-dir ./soundfonts --midi *.mid --baseline ./run-1 --output-dir ./run-2
  `);
}

// ---------------------------------------------------------------------------
// Prerequisites Check
// ---------------------------------------------------------------------------

function checkPrerequisites(): void {
  try {
    execSync('which sfizz_render', { stdio: 'pipe' });
  } catch {
    console.error('Error: sfizz_render not found in PATH.');
    console.error('Install sfizz or run inside Docker.');
    process.exit(1);
  }

  try {
    execSync('which ffmpeg', { stdio: 'pipe' });
  } catch {
    console.error('Error: ffmpeg not found in PATH.');
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// MIDI File → Composition
// ---------------------------------------------------------------------------

async function parseMidiFile(filePath: string): Promise<{ name: string; composition: any }> {
  const buffer = fs.readFileSync(filePath);
  const name = path.basename(filePath, path.extname(filePath));

  console.log(`  Parsing MIDI: ${path.basename(filePath)}...`);
  const transcription = transcribeMidi(buffer);
  const composition = toComposition(transcription, name);

  console.log(`  Tracks: ${composition.tracks.length}, Tempo: ${composition.tempo}`);
  for (const track of composition.tracks) {
    const instrument = track.instrumentId || 'piano';
    console.log(`    - ${track.name || 'Untitled'} (${instrument})`);
  }

  return { name, composition };
}

// ---------------------------------------------------------------------------
// Baseline Comparison
// ---------------------------------------------------------------------------

function loadBaselineMetrics(baselineDir: string, compositionName: string): AudioMetrics | null {
  const metricsPath = path.join(baselineDir, compositionName, `${compositionName}-metrics.json`);
  if (!fs.existsSync(metricsPath)) return null;

  try {
    return JSON.parse(fs.readFileSync(metricsPath, 'utf-8'));
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { soundfontsDir, midiFiles, outputDir, intermediates, json, baseline } = parseArgs();

  checkPrerequisites();

  console.log('=== MIDI File Renderer (Backend Pipeline) ===');
  console.log(`Soundfonts:     ${soundfontsDir}`);
  console.log(`Output:         ${outputDir}`);
  console.log(`MIDI files:     ${midiFiles.length}`);
  console.log(`Intermediates:  ${intermediates ? 'yes' : 'no'}`);
  console.log(`Baseline:       ${baseline || 'none'}`);
  if (intermediates) {
    console.log(`Pipeline stages: ${STAGE_NAMES.join(' → ')}`);
  }
  console.log('');

  fs.mkdirSync(outputDir, { recursive: true });

  const summaries: CompositionMetricsSummary[] = [];
  const renderResults: { name: string; success: boolean; error?: string; durationMs: number }[] = [];

  for (let i = 0; i < midiFiles.length; i++) {
    const midiFile = midiFiles[i];
    const progress = `[${i + 1}/${midiFiles.length}]`;
    console.log(`${progress} Processing "${path.basename(midiFile)}"...`);

    const startTime = Date.now();
    try {
      // 1. Parse MIDI to Composition
      const { name, composition } = await parseMidiFile(midiFile);

      // 2. Render through backend pipeline
      console.log(`  Rendering through backend pipeline...`);
      const output = await renderWithPipeline(composition, soundfontsDir, intermediates);

      // 3. Save outputs
      saveRenderOutput(output, outputDir, name, intermediates);

      // 4. Analyze final output
      const metrics: AudioMetrics = JSON.parse(output.finalMetrics);
      const durationMs = Date.now() - startTime;
      const isSilent = (metrics.peakDbfs ?? -120) <= -100;

      if (isSilent) {
        console.log(`  WARNING: Render produced silence — skipping from analysis`);
        renderResults.push({ name, success: false, error: 'Rendered as silence', durationMs });
      } else {
        summaries.push(extractSummary(name, metrics));
        renderResults.push({ name, success: true, durationMs });
      }

      // Print key metrics
      console.log(`  LUFS: ${metrics.integratedLufs?.toFixed(1) ?? 'N/A'}`);
      console.log(`  Peak: ${metrics.peakDbfs?.toFixed(1) ?? 'N/A'} dBFS`);
      console.log(`  Centroid: ${metrics.spectralCentroidHz?.toFixed(0) ?? 'N/A'} Hz`);
      console.log(`  Crest: ${metrics.crestFactor?.toFixed(1) ?? 'N/A'}`);
      console.log(`  Clipping: ${((metrics.clippingPercent ?? 0) * 100).toFixed(3)}%`);
      console.log(`  Stereo width: ${metrics.stereoWidth?.toFixed(3) ?? 'N/A'}`);
      console.log(`  HNR: ${metrics.harmonicToNoiseRatio?.toFixed(1) ?? 'N/A'} dB`);
      console.log(`  Done in ${(durationMs / 1000).toFixed(1)}s`);

      // 5. Baseline comparison (if provided)
      if (baseline) {
        const baselineMetrics = loadBaselineMetrics(baseline, name);
        if (baselineMetrics) {
          console.log(`  Baseline comparison available (see report)`);
        } else {
          console.log(`  No baseline found for "${name}"`);
        }
      }
    } catch (err: unknown) {
      const durationMs = Date.now() - startTime;
      const message = err instanceof Error ? err.message : String(err);
      renderResults.push({
        name: path.basename(midiFile, '.mid'),
        success: false,
        error: message,
        durationMs,
      });
      console.error(`  ERROR: ${message}`);
    }
    console.log('');
  }

  // --- Generate tuning report ---
  const aggregates = computeAggregates(summaries);
  const suggestions = generateSuggestions(aggregates, 'backend');
  const converged = checkConvergence(aggregates);

  const report: TuningReport = {
    pipeline: 'backend',
    timestamp: new Date().toISOString(),
    compositions: summaries,
    aggregates,
    suggestions,
    targetRanges: TARGET_RANGES,
    converged,
  };

  // Write text report
  const textReport = formatTextReport(report);
  const textPath = path.join(outputDir, 'report.txt');
  fs.writeFileSync(textPath, textReport);

  // Write JSON report
  const jsonPath = path.join(outputDir, 'report.json');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  // Print report to console
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(textReport);
  }

  // --- Summary ---
  console.log('');
  console.log('=== Summary ===');
  const succeeded = renderResults.filter(r => r.success).length;
  const failed = renderResults.filter(r => !r.success).length;
  const totalMs = renderResults.reduce((sum, r) => sum + r.durationMs, 0);

  for (const r of renderResults) {
    const status = r.success ? 'OK' : 'FAIL';
    const time = `${(r.durationMs / 1000).toFixed(1)}s`;
    console.log(`  ${status.padEnd(5)} ${r.name.padEnd(40)} ${time}`);
    if (r.error) {
      console.log(`        ${r.error}`);
    }
  }

  console.log('');
  console.log(`${succeeded} succeeded, ${failed} failed, ${(totalMs / 1000).toFixed(1)}s total`);
  console.log(`Reports: ${textPath}`);
  console.log(`         ${jsonPath}`);

  if (suggestions.length > 0) {
    console.log(`\nTuning suggestions: ${suggestions.length} (see report for details)`);
  }
  if (converged) {
    console.log('All metrics within target ranges.');
  }

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
