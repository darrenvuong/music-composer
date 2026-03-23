#!/usr/bin/env npx tsx

/**
 * Render MIDI files through the frontend audio pipeline via Playwright.
 *
 * Uses a headless browser to:
 * 1. Load the web app
 * 2. Import each MIDI file
 * 3. Trigger offline stem export (OfflineAudioContext + smplr instruments)
 * 4. Download the rendered WAV
 * 5. Analyze with audioMetrics
 *
 * This captures the exact frontend audio chain (smplr samples, reverb,
 * velocity curves, instrument gains) without requiring real-time playback.
 *
 * Usage:
 *   npx tsx scripts/render-midi-frontend.ts --midi file1.mid file2.mid
 *   npx tsx scripts/render-midi-frontend.ts --midi *.mid --output-dir ./frontend-renders --json
 */

import * as fs from 'fs';
import * as path from 'path';
import { chromium, type Browser, type Page } from 'playwright';
import { analyzeAudio } from '../packages/audio-renderer/src/audioMetrics';
import { metricsToJson } from '../packages/audio-renderer/src/audioMetrics';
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

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

interface CliArgs {
  midiFiles: string[];
  outputDir: string;
  json: boolean;
  baseline: string | null;
  devServerUrl: string;
  startServer: boolean;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let outputDir = './frontend-renders';
  let json = false;
  let baseline: string | null = null;
  let devServerUrl = 'http://localhost:5173';
  let startServer = true;
  const midiFiles: string[] = [];

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--output-dir':
        outputDir = args[++i];
        break;
      case '--json':
        json = true;
        break;
      case '--baseline':
        baseline = args[++i];
        break;
      case '--url':
        devServerUrl = args[++i];
        break;
      case '--no-server':
        startServer = false;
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

  for (const f of midiFiles) {
    if (!fs.existsSync(f)) {
      console.error(`Error: MIDI file not found: ${f}`);
      process.exit(1);
    }
  }

  return {
    midiFiles: midiFiles.map(f => path.resolve(f)),
    outputDir: path.resolve(outputDir),
    json,
    baseline: baseline ? path.resolve(baseline) : null,
    devServerUrl,
    startServer,
  };
}

function printUsage(): void {
  console.log(`
Usage: npx tsx scripts/render-midi-frontend.ts [options]

Options:
  --midi <files...>         MIDI files to render (required, 1 or more)
  --output-dir <path>       Output directory (default: ./frontend-renders)
  --json                    Output machine-readable JSON report
  --baseline <path>         Previous render directory for A/B comparison
  --url <url>               Dev server URL (default: http://localhost:5173)
  --no-server               Don't start dev server (assume it's already running)
  --help                    Show this help

Examples:
  npx tsx scripts/render-midi-frontend.ts --midi song1.mid song2.mid
  npx tsx scripts/render-midi-frontend.ts --midi *.mid --json --output-dir ./run-1
  npx tsx scripts/render-midi-frontend.ts --midi *.mid --no-server --url http://localhost:5173
  `);
}

// ---------------------------------------------------------------------------
// Dev Server Management
// ---------------------------------------------------------------------------

import { spawn, type ChildProcess } from 'child_process';

let serverProcess: ChildProcess | null = null;

async function startDevServer(url: string): Promise<void> {
  console.log('Starting dev server...');
  serverProcess = spawn('pnpm', ['--filter', 'web', 'dev'], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'pipe',
    env: { ...process.env, BROWSER: 'none' },
  });

  // Wait for server to be ready
  const maxWait = 60000;
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    try {
      const resp = await fetch(url);
      if (resp.ok) {
        console.log('Dev server ready');
        return;
      }
    } catch {
      // Not ready yet
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error(`Dev server did not start within ${maxWait / 1000}s`);
}

function stopDevServer(): void {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
}

// ---------------------------------------------------------------------------
// Playwright Rendering
// ---------------------------------------------------------------------------

async function renderMidiInBrowser(
  page: Page,
  midiFilePath: string,
  outputDir: string,
): Promise<{ name: string; wavBuffers: Array<{ trackName: string; buffer: Buffer }> }> {
  const name = path.basename(midiFilePath, path.extname(midiFilePath));
  const compositionDir = path.join(outputDir, name);
  fs.mkdirSync(compositionDir, { recursive: true });

  // Navigate to app (fresh state)
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Upload MIDI file via the hidden file input
  const fileInput = page.locator('input[type="file"][accept=".mid,.midi"]');
  await fileInput.setInputFiles(midiFilePath);

  // Wait for MIDI import to complete (composition loads into state)
  await page.waitForTimeout(2000);

  // Export all stems via page.evaluate
  // This runs inside the browser context using OfflineAudioContext
  const stemsData = await page.evaluate(async () => {
    // Access the composition from the app's state
    // The app stores composition in a global-ish store
    const appRoot = document.querySelector('[data-composition]');
    const compositionJson = appRoot?.getAttribute('data-composition');

    if (!compositionJson) {
      // Try to find composition via the store/hook system
      // The StemExportModal uses the composition prop directly
      // We need to access it through the window or app state
      throw new Error('Could not find composition in DOM. The app may need a data bridge for automation.');
    }

    const composition = JSON.parse(compositionJson);
    const { exportAllStems } = await import('audio-bridge');

    const stems = await exportAllStems(composition, { format: 'wav' });

    // Convert blobs to base64 for transfer back to Node
    const results: Array<{ trackName: string; data: string }> = [];
    for (const stem of stems) {
      const arrayBuffer = await stem.blob.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      results.push({ trackName: stem.trackName, data: base64 });
    }

    return results;
  });

  // Convert base64 back to Buffers and save
  const wavBuffers: Array<{ trackName: string; buffer: Buffer }> = [];
  for (const stem of stemsData) {
    const buffer = Buffer.from(stem.data, 'base64');
    const safeName = stem.trackName.replace(/[^a-z0-9]/gi, '_');
    const wavPath = path.join(compositionDir, `${safeName}.wav`);
    fs.writeFileSync(wavPath, buffer);
    wavBuffers.push({ trackName: stem.trackName, buffer });
  }

  return { name, wavBuffers };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { midiFiles, outputDir, json, baseline, devServerUrl, startServer: shouldStartServer } = parseArgs();

  console.log('=== MIDI File Renderer (Frontend Pipeline via Playwright) ===');
  console.log(`Output:         ${outputDir}`);
  console.log(`MIDI files:     ${midiFiles.length}`);
  console.log(`Server:         ${devServerUrl}`);
  console.log(`Baseline:       ${baseline || 'none'}`);
  console.log('');

  fs.mkdirSync(outputDir, { recursive: true });

  // Start dev server if needed
  if (shouldStartServer) {
    await startDevServer(devServerUrl);
  }

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();

    const summaries: CompositionMetricsSummary[] = [];
    const renderResults: { name: string; success: boolean; error?: string; durationMs: number }[] = [];

    for (let i = 0; i < midiFiles.length; i++) {
      const midiFile = midiFiles[i];
      const progress = `[${i + 1}/${midiFiles.length}]`;
      console.log(`${progress} Rendering "${path.basename(midiFile)}" via frontend...`);

      const startTime = Date.now();
      const page = await context.newPage();

      try {
        const { name, wavBuffers } = await renderMidiInBrowser(page, midiFile, outputDir);

        // Analyze each stem and combine metrics
        // For the tuning report, analyze the first/main stem (or mix all)
        if (wavBuffers.length > 0) {
          // Analyze the first track as representative
          const metrics = analyzeAudio(wavBuffers[0].buffer);
          const metricsJson = metricsToJson(metrics);

          // Save metrics
          const compositionDir = path.join(outputDir, name);
          fs.writeFileSync(
            path.join(compositionDir, `${name}-metrics.json`),
            metricsJson
          );

          summaries.push(extractSummary(name, metrics));

          const durationMs = Date.now() - startTime;
          renderResults.push({ name, success: true, durationMs });

          console.log(`  Tracks rendered: ${wavBuffers.length}`);
          console.log(`  LUFS: ${metrics.integratedLufs?.toFixed(1) ?? 'N/A'}`);
          console.log(`  Peak: ${metrics.peakDbfs?.toFixed(1) ?? 'N/A'} dBFS`);
          console.log(`  Done in ${(durationMs / 1000).toFixed(1)}s`);
        } else {
          throw new Error('No stems produced');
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
      } finally {
        await page.close();
      }
      console.log('');
    }

    // --- Generate tuning report ---
    const aggregates = computeAggregates(summaries);
    const suggestions = generateSuggestions(aggregates, 'frontend');
    const converged = checkConvergence(aggregates);

    const report: TuningReport = {
      pipeline: 'frontend',
      timestamp: new Date().toISOString(),
      compositions: summaries,
      aggregates,
      suggestions,
      targetRanges: TARGET_RANGES,
      converged,
    };

    // Write reports
    const textReport = formatTextReport(report);
    fs.writeFileSync(path.join(outputDir, 'report.txt'), textReport);
    fs.writeFileSync(path.join(outputDir, 'report.json'), JSON.stringify(report, null, 2));

    if (json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(textReport);
    }

    // Summary
    console.log('');
    console.log('=== Summary ===');
    const succeeded = renderResults.filter(r => r.success).length;
    const failed = renderResults.filter(r => !r.success).length;
    console.log(`${succeeded} succeeded, ${failed} failed`);

    if (suggestions.length > 0) {
      console.log(`Tuning suggestions: ${suggestions.length}`);
    }

    if (failed > 0) process.exit(1);
  } finally {
    if (browser) await browser.close();
    stopDevServer();
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  stopDevServer();
  process.exit(1);
});
