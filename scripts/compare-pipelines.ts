#!/usr/bin/env npx tsx

/**
 * Compare backend renders against each other across all test compositions.
 *
 * Renders each test composition, then compares metrics across compositions
 * to identify which compositions expose the most quality issues.
 *
 * For frontend vs backend comparison, use compare-renders.ts with
 * manually exported files (frontend WebM + backend WAV/MP3).
 *
 * Usage:
 *   npx tsx scripts/compare-pipelines.ts --soundfonts-dir /path/to/soundfonts --output-dir ./pipeline-comparison
 *   npx tsx scripts/compare-pipelines.ts --soundfonts-dir /path/to/soundfonts --a solo-piano-scales --b full-mix
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { ALL_TEST_COMPOSITIONS } from './test-compositions';
import { renderWithPipeline } from './lib/renderHelpers';
import {
  analyzeAudio,
  compareMetrics,
  formatComparisonReport,
  formatComparisonJson,
} from '../packages/audio-renderer/src';

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface CliArgs {
  soundfontsDir: string;
  outputDir: string;
  compA: string | null;
  compB: string | null;
  json: boolean;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let soundfontsDir = '';
  let outputDir = './pipeline-comparison';
  let compA: string | null = null;
  let compB: string | null = null;
  let json = false;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--soundfonts-dir':
        soundfontsDir = args[++i];
        break;
      case '--output-dir':
        outputDir = args[++i];
        break;
      case '--a':
        compA = args[++i];
        break;
      case '--b':
        compB = args[++i];
        break;
      case '--json':
        json = true;
        break;
      case '--help':
        console.log(`
Usage: npx tsx scripts/compare-pipelines.ts [options]

Options:
  --soundfonts-dir <path>   Path to soundfonts directory (required)
  --output-dir <path>       Output directory (default: ./pipeline-comparison)
  --a <name>                First composition to compare
  --b <name>                Second composition to compare
  --json                    Output JSON instead of text
  --help                    Show this help

Without --a/--b, renders all compositions and produces a cross-comparison matrix.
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

  return {
    soundfontsDir: path.resolve(soundfontsDir),
    outputDir: path.resolve(outputDir),
    compA,
    compB,
    json,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { soundfontsDir, outputDir, compA, compB, json } = parseArgs();

  try {
    execSync('which sfizz_render', { stdio: 'pipe' });
    execSync('which ffmpeg', { stdio: 'pipe' });
  } catch {
    console.error('Error: sfizz_render and ffmpeg must be in PATH');
    process.exit(1);
  }

  fs.mkdirSync(outputDir, { recursive: true });

  // If comparing two specific compositions
  if (compA && compB) {
    const tcA = ALL_TEST_COMPOSITIONS.find((c) => c.name === compA);
    const tcB = ALL_TEST_COMPOSITIONS.find((c) => c.name === compB);
    if (!tcA || !tcB) {
      console.error('Error: composition not found');
      console.error('Valid:', ALL_TEST_COMPOSITIONS.map((c) => c.name).join(', '));
      process.exit(1);
    }

    console.error(`Rendering ${compA}...`);
    const outA = await renderWithPipeline(tcA.composition, soundfontsDir, false);
    const metricsA = analyzeAudio(outA.finalWav);

    console.error(`Rendering ${compB}...`);
    const outB = await renderWithPipeline(tcB.composition, soundfontsDir, false);
    const metricsB = analyzeAudio(outB.finalWav);

    const result = compareMetrics(metricsA, metricsB, compA, compB);
    const report = json ? formatComparisonJson(result) : formatComparisonReport(result);
    console.log(report);

    fs.writeFileSync(
      path.join(outputDir, `${compA}-vs-${compB}.${json ? 'json' : 'txt'}`),
      report,
    );
    return;
  }

  // Render all compositions and build a metrics summary
  console.log('=== Cross-Composition Pipeline Analysis ===');
  console.log(`Soundfonts: ${soundfontsDir}`);
  console.log('');

  const rendered: { name: string; metrics: ReturnType<typeof analyzeAudio> }[] = [];

  for (let i = 0; i < ALL_TEST_COMPOSITIONS.length; i++) {
    const tc = ALL_TEST_COMPOSITIONS[i];
    console.log(`[${i + 1}/${ALL_TEST_COMPOSITIONS.length}] Rendering "${tc.name}"...`);

    try {
      const output = await renderWithPipeline(tc.composition, soundfontsDir, false);
      const metrics = analyzeAudio(output.finalWav);
      rendered.push({ name: tc.name, metrics });

      // Save individual WAV + metrics
      const wavPath = path.join(outputDir, `${tc.name}.wav`);
      const jsonPath = path.join(outputDir, `${tc.name}-metrics.json`);
      fs.writeFileSync(wavPath, output.finalWav);
      fs.writeFileSync(jsonPath, JSON.stringify(metrics, null, 2));
    } catch (err: unknown) {
      console.error(`  ERROR: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Print summary table
  console.log('\n--- Summary Table ---');
  console.log(
    `${'Composition'.padEnd(25)} ${'LUFS'.padStart(7)} ${'Peak'.padStart(7)} ${'Crest'.padStart(7)} ${'Centroid'.padStart(9)} ${'Flat'.padStart(7)} ${'HNR'.padStart(7)} ${'Clip%'.padStart(7)}`
  );
  console.log('-'.repeat(85));

  for (const r of rendered) {
    const m = r.metrics;
    console.log(
      `${r.name.padEnd(25)} ${(m.integratedLufs?.toFixed(1) ?? 'N/A').padStart(7)} ${(m.peakDbfs?.toFixed(1) ?? 'N/A').padStart(7)} ${(m.crestFactor?.toFixed(1) ?? 'N/A').padStart(7)} ${(m.spectralCentroid?.toFixed(0) ?? 'N/A').padStart(9)} ${(m.spectralFlatness?.toFixed(3) ?? 'N/A').padStart(7)} ${(m.harmonicToNoiseRatio?.toFixed(1) ?? 'N/A').padStart(7)} ${((m.clippingPercent ?? 0) * 100).toFixed(3).padStart(7)}`
    );
  }

  // Save summary
  fs.writeFileSync(
    path.join(outputDir, 'cross-comparison.json'),
    JSON.stringify(
      rendered.map((r) => ({ name: r.name, ...r.metrics })),
      null,
      2,
    ),
  );

  console.log(`\nResults: ${outputDir}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
