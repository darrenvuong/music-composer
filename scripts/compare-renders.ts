#!/usr/bin/env npx tsx

/**
 * Compare two audio files (WAV, WebM, MP3, OGG, FLAC) and produce
 * a structured quality diff.
 *
 * Usage:
 *   npx tsx scripts/compare-renders.ts --a before.wav --b after.webm
 *   npx tsx scripts/compare-renders.ts --a before.wav --b after.mp3 --json
 *   npx tsx scripts/compare-renders.ts --a before.wav --b after.wav --label-a "Backend v1" --label-b "Backend v2"
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  analyzeAudio,
  normalizeToWav,
  compareMetrics,
  formatComparisonReport,
  formatComparisonJson,
} from '../packages/audio-renderer/src';

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface CliArgs {
  fileA: string;
  fileB: string;
  labelA: string;
  labelB: string;
  json: boolean;
  outputFile: string | null;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let fileA = '';
  let fileB = '';
  let labelA = '';
  let labelB = '';
  let json = false;
  let outputFile: string | null = null;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--a':
        fileA = args[++i];
        break;
      case '--b':
        fileB = args[++i];
        break;
      case '--label-a':
        labelA = args[++i];
        break;
      case '--label-b':
        labelB = args[++i];
        break;
      case '--json':
        json = true;
        break;
      case '--output':
        outputFile = args[++i];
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

  if (!fileA || !fileB) {
    console.error('Error: --a and --b are required');
    printUsage();
    process.exit(1);
  }

  for (const f of [fileA, fileB]) {
    if (!fs.existsSync(f)) {
      console.error(`Error: file not found: ${f}`);
      process.exit(1);
    }
  }

  return {
    fileA: path.resolve(fileA),
    fileB: path.resolve(fileB),
    labelA: labelA || path.basename(fileA),
    labelB: labelB || path.basename(fileB),
    json,
    outputFile: outputFile ? path.resolve(outputFile) : null,
  };
}

function printUsage(): void {
  console.log(`
Usage: npx tsx scripts/compare-renders.ts [options]

Options:
  --a <file>           First audio file (WAV/WebM/MP3/OGG/FLAC) (required)
  --b <file>           Second audio file (required)
  --label-a <label>    Label for first file (default: filename)
  --label-b <label>    Label for second file (default: filename)
  --json               Output as JSON instead of human-readable text
  --output <file>      Write report to file instead of stdout
  --help               Show this help
  `);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { fileA, fileB, labelA, labelB, json, outputFile } = parseArgs();

  console.error(`Analyzing ${labelA}...`);
  const bufA = fs.readFileSync(fileA);
  const wavA = await normalizeToWav(bufA);
  const metricsA = analyzeAudio(wavA);

  console.error(`Analyzing ${labelB}...`);
  const bufB = fs.readFileSync(fileB);
  const wavB = await normalizeToWav(bufB);
  const metricsB = analyzeAudio(wavB);

  console.error('Comparing...');
  const result = compareMetrics(metricsA, metricsB, labelA, labelB);

  const report = json
    ? formatComparisonJson(result)
    : formatComparisonReport(result);

  if (outputFile) {
    fs.writeFileSync(outputFile, report);
    console.error(`Report written to ${outputFile}`);
  } else {
    console.log(report);
  }

  // Exit with non-zero if critical degradations found
  if (result.summary.criticalDegradations.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
