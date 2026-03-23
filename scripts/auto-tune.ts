#!/usr/bin/env npx tsx

/**
 * Automated audio quality tuning loop.
 *
 * Renders MIDI files → analyzes metrics → adjusts audioConfig constants →
 * re-renders → checks for improvement. Repeats until metrics converge
 * within target ranges or max iterations reached.
 *
 * Supports both backend (sfizz) and frontend (Playwright) pipelines,
 * tuning each independently — frontend changes never affect backend config
 * and vice versa.
 *
 * Usage:
 *   npx tsx scripts/auto-tune.ts --midi file1.mid file2.mid --soundfonts-dir /path --pipeline backend
 *   npx tsx scripts/auto-tune.ts --midi *.mid --soundfonts-dir /path --pipeline both --max-iterations 10
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync, spawn, type ChildProcess } from 'child_process';
import {
  readConfigValue,
  writeConfigValue,
  snapshotConfig,
  restoreConfig,
  readAllConfigValues,
  type ConfigTarget,
} from './lib/configEditor';
import type { TuningReport, TuningSuggestion } from './lib/tuningSuggestions';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Pipeline = 'backend' | 'frontend' | 'both';

interface CliArgs {
  midiFiles: string[];
  soundfontsDir: string;
  pipeline: Pipeline;
  maxIterations: number;
  outputDir: string;
}

interface IterationResult {
  iteration: number;
  pipeline: string;
  configChanges: Array<{ constant: string; oldValue: number; newValue: number; target: ConfigTarget }>;
  report: TuningReport | null;
  converged: boolean;
  rolledBack: string[];
}

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let soundfontsDir = '';
  let outputDir = './tuning-session';
  let pipeline: Pipeline = 'backend';
  let maxIterations = 5;
  const midiFiles: string[] = [];

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--soundfonts-dir':
        soundfontsDir = args[++i];
        break;
      case '--output-dir':
        outputDir = args[++i];
        break;
      case '--pipeline':
        pipeline = args[++i] as Pipeline;
        if (!['backend', 'frontend', 'both'].includes(pipeline)) {
          console.error(`Error: --pipeline must be backend, frontend, or both`);
          process.exit(1);
        }
        break;
      case '--max-iterations':
        maxIterations = parseInt(args[++i], 10);
        if (isNaN(maxIterations) || maxIterations < 1) {
          console.error('Error: --max-iterations must be a positive integer');
          process.exit(1);
        }
        break;
      case '--midi':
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

  if (midiFiles.length === 0) {
    console.error('Error: --midi requires at least one MIDI file');
    printUsage();
    process.exit(1);
  }

  if ((pipeline === 'backend' || pipeline === 'both') && !soundfontsDir) {
    console.error('Error: --soundfonts-dir is required for backend pipeline');
    printUsage();
    process.exit(1);
  }

  for (const f of midiFiles) {
    if (!fs.existsSync(f)) {
      console.error(`Error: MIDI file not found: ${f}`);
      process.exit(1);
    }
  }

  return {
    midiFiles: midiFiles.map(f => path.resolve(f)),
    soundfontsDir: soundfontsDir ? path.resolve(soundfontsDir) : '',
    pipeline,
    maxIterations,
    outputDir: path.resolve(outputDir),
  };
}

function printUsage(): void {
  console.log(`
Usage: npx tsx scripts/auto-tune.ts [options]

Options:
  --midi <files...>           MIDI files to use for tuning (required)
  --soundfonts-dir <path>     Path to soundfonts (required for backend/both)
  --pipeline <type>           backend, frontend, or both (default: backend)
  --max-iterations <n>        Maximum tuning iterations (default: 5)
  --output-dir <path>         Output directory (default: ./tuning-session)
  --help                      Show this help

Examples:
  npx tsx scripts/auto-tune.ts --midi song1.mid song2.mid --soundfonts-dir ./soundfonts --pipeline backend
  npx tsx scripts/auto-tune.ts --midi *.mid --soundfonts-dir ./soundfonts --pipeline both --max-iterations 10
  `);
}

// ---------------------------------------------------------------------------
// Rendering Helpers
// ---------------------------------------------------------------------------

function runBackendRender(midiFiles: string[], soundfontsDir: string, outputDir: string): TuningReport | null {
  const midiArgs = midiFiles.map(f => `"${f}"`).join(' ');
  try {
    execSync(
      `npx tsx scripts/render-midi-files.ts --soundfonts-dir "${soundfontsDir}" --midi ${midiArgs} --output-dir "${outputDir}" --json`,
      { cwd: path.resolve(__dirname, '..'), stdio: 'pipe', timeout: 600000 }
    );
  } catch (err: unknown) {
    // The script may exit with code 1 if some renders fail, but still produce a report
    const stderr = (err as any)?.stderr?.toString() || '';
    if (stderr && !fs.existsSync(path.join(outputDir, 'report.json'))) {
      console.error('Backend render failed:', stderr);
      return null;
    }
  }

  const reportPath = path.join(outputDir, 'report.json');
  if (!fs.existsSync(reportPath)) return null;
  return JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
}

function runFrontendRender(midiFiles: string[], outputDir: string): TuningReport | null {
  const midiArgs = midiFiles.map(f => `"${f}"`).join(' ');
  try {
    execSync(
      `npx tsx scripts/render-midi-frontend.ts --midi ${midiArgs} --output-dir "${outputDir}" --json --no-server`,
      { cwd: path.resolve(__dirname, '..'), stdio: 'pipe', timeout: 600000 }
    );
  } catch (err: unknown) {
    const stderr = (err as any)?.stderr?.toString() || '';
    if (stderr && !fs.existsSync(path.join(outputDir, 'report.json'))) {
      console.error('Frontend render failed:', stderr);
      return null;
    }
  }

  const reportPath = path.join(outputDir, 'report.json');
  if (!fs.existsSync(reportPath)) return null;
  return JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
}

// ---------------------------------------------------------------------------
// Suggestion Application
// ---------------------------------------------------------------------------

/** Step sizes for adjusting constants (fraction of current value) */
const STEP_SIZES: Record<string, number> = {
  FINAL_LOUDNESS_BOOST: 0.1,
  LUFS_TARGET: 1.0,        // 1 LU step
  HIGH_SHELF_GAIN_DB: 0.5, // 0.5 dB step
  HIGH_SHELF_FREQUENCY: 200,
  STEREO_PAN_RANGE: 0.05,
  REVERB_WET_MIX: 0.02,
  REVERB_DECAY: 0.2,
  DEFAULT_PLAYBACK_VELOCITY: 0.05,
  DEFAULT_VELOCITY: 5,
};

function applySuggestion(
  suggestion: TuningSuggestion,
): { constant: string; oldValue: number; newValue: number; target: ConfigTarget } | null {
  const target: ConfigTarget = suggestion.configFile === 'audio-renderer' ? 'backend' : 'frontend';
  const constantName = suggestion.constant;

  // Skip non-numeric constants (like INSTRUMENT_GAIN)
  if (constantName.includes('(') || constantName.includes('INSTRUMENT_GAIN')) {
    return null;
  }

  const currentValue = readConfigValue(target, constantName);
  if (currentValue === null) return null;

  const step = STEP_SIZES[constantName] ?? Math.abs(currentValue * 0.1);

  // Determine direction from suggestion message
  const msg = suggestion.message.toLowerCase();
  let newValue: number;
  if (msg.includes('reduce') || msg.includes('decrease')) {
    newValue = currentValue - step;
  } else if (msg.includes('increase')) {
    newValue = currentValue + step;
  } else {
    return null; // Can't determine direction
  }

  // Sanity bounds
  if (constantName === 'REVERB_WET_MIX') newValue = Math.max(0, Math.min(1, newValue));
  if (constantName === 'STEREO_PAN_RANGE') newValue = Math.max(0, Math.min(1, newValue));
  if (constantName === 'DEFAULT_PLAYBACK_VELOCITY') newValue = Math.max(0.1, Math.min(1, newValue));
  if (constantName === 'FINAL_LOUDNESS_BOOST') newValue = Math.max(0.5, Math.min(3, newValue));
  if (constantName === 'LUFS_TARGET') newValue = Math.max(-20, Math.min(-3, newValue));
  if (constantName === 'HIGH_SHELF_GAIN_DB') newValue = Math.max(-6, Math.min(6, newValue));

  // Clean up floating point artifacts (e.g. 0.6499999999999999 → 0.65)
  newValue = parseFloat(newValue.toPrecision(10));

  const success = writeConfigValue(target, constantName, newValue);
  if (!success) return null;

  return { constant: constantName, oldValue: currentValue, newValue, target };
}

// ---------------------------------------------------------------------------
// Main Loop
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { midiFiles, soundfontsDir, pipeline, maxIterations, outputDir } = parseArgs();

  console.log('=== Automated Audio Tuning ===');
  console.log(`Pipeline:       ${pipeline}`);
  console.log(`Max iterations: ${maxIterations}`);
  console.log(`MIDI files:     ${midiFiles.length}`);
  console.log(`Output:         ${outputDir}`);
  console.log('');

  fs.mkdirSync(outputDir, { recursive: true });

  // Start dev server for frontend pipeline
  let devServerProcess: ChildProcess | null = null;
  const devServerUrl = 'http://localhost:5173';
  const needsDevServer = pipeline === 'frontend' || pipeline === 'both';
  if (needsDevServer) {
    console.log('Starting dev server for frontend pipeline...');
    devServerProcess = spawn('pnpm', ['--filter', 'web', 'dev'], {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'pipe',
      env: { ...process.env, BROWSER: 'none' },
    });
    const maxWait = 60000;
    const start = Date.now();
    let ready = false;
    while (Date.now() - start < maxWait) {
      try {
        const resp = await fetch(devServerUrl);
        if (resp.ok) { ready = true; break; }
      } catch { /* not ready */ }
      await new Promise(r => setTimeout(r, 1000));
    }
    if (!ready) {
      devServerProcess.kill();
      throw new Error(`Dev server did not start within ${maxWait / 1000}s`);
    }
    console.log('Dev server ready\n');
  }

  const stopDevServer = () => {
    if (devServerProcess) { devServerProcess.kill(); devServerProcess = null; }
  };

  const iterations: IterationResult[] = [];
  const pipelines = pipeline === 'both' ? ['backend', 'frontend'] as const : [pipeline] as const;

  // Save initial config snapshots for rollback
  const snapshots: Record<string, Record<string, number>> = {};
  for (const p of pipelines) {
    const target: ConfigTarget = p === 'backend' ? 'backend' : 'frontend';
    snapshots[p] = snapshotConfig(target);
  }

  for (let iter = 0; iter <= maxIterations; iter++) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`ITERATION ${iter}${iter === 0 ? ' (baseline)' : ''}`);
    console.log(`${'='.repeat(60)}\n`);

    let allConverged = true;

    for (const p of pipelines) {
      const runDir = path.join(outputDir, `run-${iter}`, p);
      fs.mkdirSync(runDir, { recursive: true });

      console.log(`--- ${p.toUpperCase()} pipeline ---`);

      // Render
      let report: TuningReport | null = null;
      if (p === 'backend') {
        report = runBackendRender(midiFiles, soundfontsDir, runDir);
      } else {
        report = runFrontendRender(midiFiles, runDir);
      }

      if (!report) {
        console.error(`  Render failed for ${p} pipeline`);
        iterations.push({
          iteration: iter,
          pipeline: p,
          configChanges: [],
          report: null,
          converged: false,
          rolledBack: [],
        });
        allConverged = false;
        continue;
      }

      console.log(`  Converged: ${report.converged}`);
      console.log(`  Suggestions: ${report.suggestions.length}`);

      if (report.converged) {
        console.log(`  ${p} pipeline: all metrics within target ranges!`);
        iterations.push({
          iteration: iter,
          pipeline: p,
          configChanges: [],
          report,
          converged: true,
          rolledBack: [],
        });
        continue;
      }

      allConverged = false;

      // Apply suggestions (only on non-baseline iterations)
      const configChanges: IterationResult['configChanges'] = [];
      const rolledBack: string[] = [];

      if (iter < maxIterations) {
        // Try suggestions in order until one can be applied
        for (const suggestion of report.suggestions) {
          const change = applySuggestion(suggestion);
          if (change) {
            console.log(`  Applying: ${suggestion.message}`);
            configChanges.push(change);
            console.log(`    ${change.constant}: ${change.oldValue} → ${change.newValue}`);
            break;
          }
        }
        if (configChanges.length === 0 && report.suggestions.length > 0) {
          console.log(`  No applicable suggestions (all are non-numeric or not found)`);
        }
      }

      iterations.push({
        iteration: iter,
        pipeline: p,
        configChanges,
        report,
        converged: false,
        rolledBack,
      });
    }

    if (allConverged) {
      console.log(`\nAll pipelines converged at iteration ${iter}!`);
      break;
    }

    if (iter === maxIterations) {
      console.log(`\nMax iterations (${maxIterations}) reached.`);
    }
  }

  // --- Write final summary ---
  const summary = {
    timestamp: new Date().toISOString(),
    pipeline,
    maxIterations,
    midiFiles: midiFiles.map(f => path.basename(f)),
    iterations,
    initialConfig: Object.fromEntries(
      Object.entries(snapshots).map(([p, s]) => [p, s])
    ),
    finalConfig: Object.fromEntries(
      pipelines.map(p => [p, readAllConfigValues(p === 'backend' ? 'backend' : 'frontend')])
    ),
    converged: iterations.length > 0 && iterations[iterations.length - 1].converged,
  };

  const summaryPath = path.join(outputDir, 'summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

  console.log(`\n=== Tuning Complete ===`);
  console.log(`Iterations: ${new Set(iterations.map(i => i.iteration)).size}`);
  console.log(`Converged: ${summary.converged}`);
  console.log(`Summary: ${summaryPath}`);

  // Show config diffs
  for (const p of pipelines) {
    const target: ConfigTarget = p === 'backend' ? 'backend' : 'frontend';
    const initial = snapshots[p];
    const final_ = readAllConfigValues(target);
    const changes = Object.entries(final_).filter(
      ([key, val]) => initial[key] !== undefined && initial[key] !== val
    );
    if (changes.length > 0) {
      console.log(`\n${p} config changes:`);
      for (const [key, val] of changes) {
        console.log(`  ${key}: ${initial[key]} → ${val}`);
      }
    }
  }

  stopDevServer();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
