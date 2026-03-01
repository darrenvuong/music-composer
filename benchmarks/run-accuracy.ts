#!/usr/bin/env tsx
/**
 * Run all accuracy tests and generate accuracy report.
 *
 * Usage: npx tsx benchmarks/run-accuracy.ts
 * Output: benchmarks/results/accuracy.json
 */
import { execSync } from 'child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createEmptyReport, addScore, formatReportMarkdown } from './accuracy-report';
import type { AccuracyReport } from './accuracy-report';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..');
const RESULTS_DIR = join(ROOT, 'benchmarks', 'results');

function getGitSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim();
  } catch {
    return 'unknown';
  }
}

function runTests(
  filter: string,
  testArgs: string = ''
): { passed: number; failed: number; total: number } {
  try {
    const output = execSync(`pnpm --filter ${filter} test ${testArgs} 2>&1`, {
      cwd: ROOT,
      encoding: 'utf-8',
      timeout: 120000,
    });
    // Parse Jest/Vitest output for test counts
    const match = output.match(
      /Tests:\s+(\d+) passed(?:,\s+(\d+) failed)?,\s+(\d+) total/
    );
    if (match) {
      return {
        passed: parseInt(match[1], 10),
        failed: match[2] ? parseInt(match[2], 10) : 0,
        total: parseInt(match[3], 10),
      };
    }
    // Try Vitest format: "Tests  X passed (X)"  or  "X passed | X failed | X total"
    const vitestMatch = output.match(
      /(\d+) passed.*?(?:(\d+) failed.*?)?(\d+) total/
    );
    if (vitestMatch) {
      return {
        passed: parseInt(vitestMatch[1], 10),
        failed: vitestMatch[2] ? parseInt(vitestMatch[2], 10) : 0,
        total: parseInt(vitestMatch[3], 10),
      };
    }
    return { passed: 0, failed: 0, total: 0 };
  } catch (error: any) {
    // Test command may exit non-zero if tests fail
    const output = error.stdout || error.stderr || '';
    const match = output.match(
      /Tests:\s+(\d+) passed(?:,\s+(\d+) failed)?,\s+(\d+) total/
    );
    if (match) {
      return {
        passed: parseInt(match[1], 10),
        failed: match[2] ? parseInt(match[2], 10) : 0,
        total: parseInt(match[3], 10),
      };
    }
    const vitestMatch = output.match(
      /(\d+) passed.*?(?:(\d+) failed.*?)?(\d+) total/
    );
    if (vitestMatch) {
      return {
        passed: parseInt(vitestMatch[1], 10),
        failed: vitestMatch[2] ? parseInt(vitestMatch[2], 10) : 0,
        total: parseInt(vitestMatch[3], 10),
      };
    }
    return { passed: 0, failed: 0, total: 0 };
  }
}

function runPlaywrightTests(): {
  passed: number;
  failed: number;
  total: number;
} {
  try {
    const output = execSync(
      `npx playwright test apps/web/e2e/notation-accuracy.spec.ts --reporter=json 2>&1`,
      { cwd: ROOT, encoding: 'utf-8', timeout: 180000 }
    );
    // Parse Playwright JSON reporter output for test counts
    try {
      const jsonStart = output.indexOf('{');
      if (jsonStart >= 0) {
        const json = JSON.parse(output.slice(jsonStart));
        const passed = json.stats?.expected || 0;
        const failed =
          (json.stats?.unexpected || 0) + (json.stats?.flaky || 0);
        return { passed, failed, total: passed + failed };
      }
    } catch {
      // Fall back to text parsing
    }
    // Fallback: parse text output "X passed", "Y failed"
    const passedMatch = output.match(/(\d+) passed/);
    const failedMatch = output.match(/(\d+) failed/);
    const passed = passedMatch ? parseInt(passedMatch[1], 10) : 0;
    const failed = failedMatch ? parseInt(failedMatch[1], 10) : 0;
    return { passed, failed, total: passed + failed };
  } catch (error: any) {
    const output = error.stdout || error.stderr || '';
    const passedMatch = output.match(/(\d+) passed/);
    const failedMatch = output.match(/(\d+) failed/);
    const passed = passedMatch ? parseInt(passedMatch[1], 10) : 0;
    const failed = failedMatch ? parseInt(failedMatch[1], 10) : 0;
    return { passed, failed, total: passed + failed };
  }
}

function loadBaseline(): AccuracyReport | null {
  const baselinePath = join(RESULTS_DIR, 'baseline.json');
  if (existsSync(baselinePath)) {
    return JSON.parse(readFileSync(baselinePath, 'utf-8'));
  }
  return null;
}

function getBaselineScore(
  baseline: AccuracyReport | null,
  name: string
): number | undefined {
  if (!baseline) return undefined;
  const score = baseline.scores.find((s) => s.name === name);
  return score?.score;
}

async function main() {
  mkdirSync(RESULTS_DIR, { recursive: true });

  const report = createEmptyReport();
  report.commit = getGitSha();

  const baseline = loadBaseline();

  console.log('Running MIDI transcriber accuracy tests...');
  const transcriberResults = runTests('midi-transcriber');
  addScore(report, {
    name: 'MIDI Transcriber Test Suite',
    category: 'midi-accuracy',
    score:
      transcriberResults.total > 0
        ? transcriberResults.passed / transcriberResults.total
        : 0,
    unit: 'pass-rate',
    threshold: 0.95,
    baseline: getBaselineScore(baseline, 'MIDI Transcriber Test Suite'),
  });

  console.log('Running MIDI exporter accuracy tests...');
  const exporterResults = runTests('midi-exporter');
  addScore(report, {
    name: 'MIDI Exporter Test Suite',
    category: 'daw-compatibility',
    score:
      exporterResults.total > 0
        ? exporterResults.passed / exporterResults.total
        : 0,
    unit: 'pass-rate',
    threshold: 0.95,
    baseline: getBaselineScore(baseline, 'MIDI Exporter Test Suite'),
  });

  console.log('Running music-engine tests...');
  const engineResults = runTests('music-engine');
  addScore(report, {
    name: 'Music Engine Test Suite',
    category: 'round-trip',
    score:
      engineResults.total > 0
        ? engineResults.passed / engineResults.total
        : 0,
    unit: 'pass-rate',
    threshold: 0.95,
    baseline: getBaselineScore(baseline, 'Music Engine Test Suite'),
  });

  console.log('Running notation accuracy Playwright tests...');
  const notationResults = runPlaywrightTests();
  addScore(report, {
    name: 'Notation Rendering Accuracy',
    category: 'notation',
    score:
      notationResults.total > 0
        ? notationResults.passed / notationResults.total
        : 0,
    unit: 'pass-rate',
    threshold: 0.9,
    baseline: getBaselineScore(baseline, 'Notation Rendering Accuracy'),
  });

  // Write JSON report
  const reportPath = join(RESULTS_DIR, 'accuracy.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nAccuracy report written to: ${reportPath}`);

  // Write markdown report
  const mdPath = join(RESULTS_DIR, 'accuracy.md');
  writeFileSync(mdPath, formatReportMarkdown(report));
  console.log(`Markdown report written to: ${mdPath}`);

  // Print summary
  console.log(
    `\nSummary: ${report.summary.passed}/${report.summary.totalTests} passed`
  );
  if (report.summary.regressions > 0) {
    console.log(
      `WARNING: ${report.summary.regressions} regressions detected!`
    );
    process.exit(1);
  }
}

main().catch(console.error);
