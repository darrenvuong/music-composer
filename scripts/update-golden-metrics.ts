#!/usr/bin/env npx tsx

/**
 * Render all test compositions and save their metrics as the golden baseline.
 *
 * The golden baseline is used by regression tests to detect unintended
 * quality changes when audio pipeline code is modified.
 *
 * Usage:
 *   npx tsx scripts/update-golden-metrics.ts --soundfonts-dir /path/to/soundfonts
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { ALL_TEST_COMPOSITIONS } from './test-compositions';
import { renderWithPipeline } from './lib/renderHelpers';

const GOLDEN_DIR = path.resolve(__dirname, '../packages/audio-renderer/src/__tests__/golden');

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(): { soundfontsDir: string } {
  const args = process.argv.slice(2);
  let soundfontsDir = '';

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--soundfonts-dir':
        soundfontsDir = args[++i];
        break;
      case '--help':
        console.log('Usage: npx tsx scripts/update-golden-metrics.ts --soundfonts-dir <path>');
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
    console.error(`Error: soundfonts directory does not exist: ${soundfontsDir}`);
    process.exit(1);
  }

  return { soundfontsDir: path.resolve(soundfontsDir) };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { soundfontsDir } = parseArgs();

  // Check prerequisites
  try {
    execSync('which sfizz_render', { stdio: 'pipe' });
    execSync('which ffmpeg', { stdio: 'pipe' });
  } catch {
    console.error('Error: sfizz_render and ffmpeg must be in PATH');
    process.exit(1);
  }

  console.log('=== Updating Golden Metrics Baseline ===');
  console.log(`Soundfonts: ${soundfontsDir}`);
  console.log(`Output:     ${GOLDEN_DIR}`);
  console.log('');

  fs.mkdirSync(GOLDEN_DIR, { recursive: true });

  let succeeded = 0;
  let failed = 0;

  for (let i = 0; i < ALL_TEST_COMPOSITIONS.length; i++) {
    const tc = ALL_TEST_COMPOSITIONS[i];
    const progress = `[${i + 1}/${ALL_TEST_COMPOSITIONS.length}]`;
    console.log(`${progress} Rendering "${tc.name}"...`);

    try {
      const output = await renderWithPipeline(tc.composition, soundfontsDir, false);

      const metricsPath = path.join(GOLDEN_DIR, `${tc.name}.json`);
      fs.writeFileSync(metricsPath, output.finalMetrics);
      console.log(`  Saved: ${tc.name}.json`);
      succeeded++;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  ERROR: ${message}`);
      failed++;
    }
  }

  console.log('');
  console.log(`Done: ${succeeded} saved, ${failed} failed`);
  console.log(`Golden baseline: ${GOLDEN_DIR}`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
