#!/usr/bin/env tsx
/**
 * Update README.md with latest accuracy scores.
 *
 * Usage: npx tsx benchmarks/update-readme-badge.ts
 *
 * Reads: benchmarks/results/accuracy.json
 * Updates: README.md (between accuracy markers)
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { AccuracyReport } from './accuracy-report';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..');
const REPORT_PATH = join(ROOT, 'benchmarks', 'results', 'accuracy.json');
const README_PATH = join(ROOT, 'README.md');

const START_MARKER = '<!-- ACCURACY-SCORES-START -->';
const END_MARKER = '<!-- ACCURACY-SCORES-END -->';

function main() {
  if (!existsSync(REPORT_PATH)) {
    console.log(
      'No accuracy report found. Run `npx tsx benchmarks/run-accuracy.ts` first.'
    );
    process.exit(1);
  }

  const report: AccuracyReport = JSON.parse(
    readFileSync(REPORT_PATH, 'utf-8')
  );

  // Build markdown table
  let section = `${START_MARKER}\n`;
  section += `### Accuracy Scores\n\n`;
  section += `| Metric | Score | Status |\n`;
  section += `|--------|-------|--------|\n`;

  for (const score of report.scores) {
    const pct = (score.score * 100).toFixed(1);
    const status =
      score.threshold !== undefined
        ? score.score >= score.threshold
          ? 'PASS'
          : 'FAIL'
        : 'INFO';
    section += `| ${score.name} | ${pct}% | ${status} |\n`;
  }

  section += `\n*Last updated: ${report.timestamp}*\n`;
  if (report.commit) {
    section += `*Commit: ${report.commit}*\n`;
  }
  section += `${END_MARKER}`;

  // Read README
  if (!existsSync(README_PATH)) {
    console.log('README.md not found. Creating with accuracy section.');
    writeFileSync(README_PATH, `# Music Composer\n\n${section}\n`);
    return;
  }

  let readme = readFileSync(README_PATH, 'utf-8');

  if (readme.includes(START_MARKER) && readme.includes(END_MARKER)) {
    // Replace existing section
    const regex = new RegExp(
      `${START_MARKER}[\\s\\S]*?${END_MARKER}`,
      'g'
    );
    readme = readme.replace(regex, section);
  } else {
    // Append section before end of file
    readme += `\n\n${section}\n`;
  }

  writeFileSync(README_PATH, readme);
  console.log('README.md updated with accuracy scores.');
}

main();
