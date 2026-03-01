/**
 * Accuracy Report Aggregator
 *
 * Collects accuracy scores from test output and produces a JSON report
 * for CI tracking and README rendering.
 */

export interface AccuracyScore {
  name: string; // Human-readable metric name
  category: string; // 'midi-accuracy' | 'daw-compatibility' | 'notation' | 'performance' | 'round-trip'
  score: number; // 0-1 (or ops/sec for performance)
  unit: string; // 'f-measure' | 'accuracy' | 'pass-rate' | 'ops/sec' | 'ms'
  baseline?: number; // Previous score for regression detection
  threshold?: number; // Minimum acceptable score
}

export interface AccuracyReport {
  version: string; // Report format version
  timestamp: string; // ISO date
  commit?: string; // Git SHA
  scores: AccuracyScore[];
  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    regressions: number; // Scores that dropped below baseline
  };
}

export function createEmptyReport(): AccuracyReport {
  return {
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    scores: [],
    summary: { totalTests: 0, passed: 0, failed: 0, regressions: 0 },
  };
}

export function addScore(report: AccuracyReport, score: AccuracyScore): void {
  report.scores.push(score);
  report.summary.totalTests++;
  if (score.threshold !== undefined && score.score >= score.threshold) {
    report.summary.passed++;
  } else if (score.threshold !== undefined) {
    report.summary.failed++;
  } else {
    report.summary.passed++; // No threshold = informational
  }
  if (score.baseline !== undefined && score.score < score.baseline * 0.95) {
    report.summary.regressions++; // 5% degradation = regression
  }
}

export function formatReportMarkdown(report: AccuracyReport): string {
  let md = `## Accuracy Report\n\n`;
  md += `**Generated:** ${report.timestamp}\n`;
  if (report.commit) md += `**Commit:** ${report.commit}\n`;
  md += `\n| Metric | Category | Score | Unit | Threshold | Status |\n`;
  md += `|--------|----------|-------|------|-----------|--------|\n`;
  for (const s of report.scores) {
    const status =
      s.threshold !== undefined
        ? s.score >= s.threshold
          ? 'PASS'
          : 'FAIL'
        : 'INFO';
    md += `| ${s.name} | ${s.category} | ${typeof s.score === 'number' ? s.score.toFixed(3) : s.score} | ${s.unit} | ${s.threshold ?? '-'} | ${status} |\n`;
  }
  md += `\n**Summary:** ${report.summary.passed}/${report.summary.totalTests} passed`;
  if (report.summary.regressions > 0) {
    md += `, ${report.summary.regressions} regressions detected`;
  }
  md += '\n';
  return md;
}
