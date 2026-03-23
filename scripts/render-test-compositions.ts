#!/usr/bin/env npx tsx

/**
 * Render standardized test compositions through the backend audio pipeline.
 *
 * For each composition, runs the full 9-stage pipeline and saves:
 * - Final WAV + metrics JSON
 * - With --intermediates: WAV + metrics at each pipeline stage
 *
 * Usage:
 *   npx tsx scripts/render-test-compositions.ts --soundfonts-dir /path/to/soundfonts --output-dir ./test-renders
 *   npx tsx scripts/render-test-compositions.ts --soundfonts-dir /path/to/soundfonts --output-dir ./test-renders --intermediates
 *   npx tsx scripts/render-test-compositions.ts --soundfonts-dir /path/to/soundfonts --output-dir ./test-renders --composition solo-piano-scales
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { ALL_TEST_COMPOSITIONS } from './test-compositions';
import { renderWithPipeline, saveRenderOutput, STAGE_NAMES } from './lib/renderHelpers';

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------

interface CliArgs {
  soundfontsDir: string;
  outputDir: string;
  intermediates: boolean;
  composition: string | null;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let soundfontsDir = '';
  let outputDir = './test-renders';
  let intermediates = false;
  let composition: string | null = null;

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
      case '--composition':
        composition = args[++i];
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

  if (composition) {
    const valid = ALL_TEST_COMPOSITIONS.map((c) => c.name);
    if (!valid.includes(composition)) {
      console.error(`Error: unknown composition "${composition}"`);
      console.error('Valid compositions:', valid.join(', '));
      process.exit(1);
    }
  }

  return {
    soundfontsDir: path.resolve(soundfontsDir),
    outputDir: path.resolve(outputDir),
    intermediates,
    composition,
  };
}

function printUsage(): void {
  console.log(`
Usage: npx tsx scripts/render-test-compositions.ts [options]

Options:
  --soundfonts-dir <path>   Path to soundfonts directory (required)
  --output-dir <path>       Output directory (default: ./test-renders)
  --intermediates           Save WAV+metrics at each pipeline stage
  --composition <name>      Render only this composition
  --help                    Show this help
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
    console.error('Install sfizz or run inside Docker: docker-compose up backend');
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
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { soundfontsDir, outputDir, intermediates, composition } = parseArgs();

  checkPrerequisites();

  const compositions = composition
    ? ALL_TEST_COMPOSITIONS.filter((c) => c.name === composition)
    : ALL_TEST_COMPOSITIONS;

  console.log('=== Backend Test Composition Renderer ===');
  console.log(`Soundfonts:     ${soundfontsDir}`);
  console.log(`Output:         ${outputDir}`);
  console.log(`Intermediates:  ${intermediates ? 'yes' : 'no'}`);
  console.log(`Compositions:   ${compositions.length}`);
  if (intermediates) {
    console.log(`Pipeline stages: ${STAGE_NAMES.join(' → ')}`);
  }
  console.log('');

  fs.mkdirSync(outputDir, { recursive: true });

  const results: { name: string; success: boolean; error?: string; durationMs: number }[] = [];

  for (let i = 0; i < compositions.length; i++) {
    const tc = compositions[i];
    const progress = `[${i + 1}/${compositions.length}]`;
    console.log(`${progress} Rendering "${tc.name}"...`);
    console.log(`  ${tc.description}`);
    console.log(`  Tracks: ${tc.composition.tracks.length}`);

    const startTime = Date.now();
    try {
      const output = await renderWithPipeline(
        tc.composition,
        soundfontsDir,
        intermediates,
      );

      saveRenderOutput(output, outputDir, tc.name, intermediates);

      const durationMs = Date.now() - startTime;
      results.push({ name: tc.name, success: true, durationMs });

      // Print key metrics from final output
      const metrics = JSON.parse(output.finalMetrics);
      console.log(`  LUFS: ${metrics.integratedLufs?.toFixed(1) ?? 'N/A'}`);
      console.log(`  Peak: ${metrics.peakDbfs?.toFixed(1) ?? 'N/A'} dBFS`);
      console.log(`  Centroid: ${metrics.spectralCentroid?.toFixed(0) ?? 'N/A'} Hz`);
      console.log(`  Crest: ${metrics.crestFactor?.toFixed(1) ?? 'N/A'}`);
      console.log(`  Clipping: ${((metrics.clippingPercent ?? 0) * 100).toFixed(3)}%`);
      if (intermediates) {
        console.log(`  Intermediate stages saved: ${output.intermediates.length}`);
      }
      console.log(`  Done in ${(durationMs / 1000).toFixed(1)}s`);
    } catch (err: unknown) {
      const durationMs = Date.now() - startTime;
      const message = err instanceof Error ? err.message : String(err);
      results.push({ name: tc.name, success: false, error: message, durationMs });
      console.error(`  ERROR: ${message}`);
    }
    console.log('');
  }

  // Summary
  console.log('=== Summary ===');
  const succeeded = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;
  const totalMs = results.reduce((sum, r) => sum + r.durationMs, 0);

  for (const r of results) {
    const status = r.success ? 'OK' : 'FAIL';
    const time = `${(r.durationMs / 1000).toFixed(1)}s`;
    console.log(`  ${status.padEnd(5)} ${r.name.padEnd(30)} ${time}`);
    if (r.error) {
      console.log(`        ${r.error}`);
    }
  }

  console.log('');
  console.log(`${succeeded} succeeded, ${failed} failed, ${(totalMs / 1000).toFixed(1)}s total`);
  console.log(`Output: ${outputDir}`);

  // Write summary JSON
  const summaryPath = path.join(outputDir, 'summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    soundfontsDir,
    intermediates,
    results: results.map(({ name, success, error, durationMs }) => ({
      name, success, error, durationMs,
    })),
  }, null, 2));
  console.log(`Summary: ${summaryPath}`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
