/**
 * Audio comparison framework for structured A/B analysis.
 *
 * Compares two sets of AudioMetrics and produces a detailed report
 * identifying improvements, degradations, and critical changes.
 *
 * Used by: compare-renders.ts CLI, regression tests, pipeline comparison.
 */

import type { AudioMetrics, FrequencyBand } from './audioMetrics';
import { FREQUENCY_BANDS } from './audioMetrics';

const BAND_NAMES = Object.keys(FREQUENCY_BANDS) as FrequencyBand[];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ChangeDirection = 'improved' | 'degraded' | 'unchanged';
export type Severity = 'critical' | 'warning' | 'info';

export interface MetricDelta {
  metric: string;
  valueA: number;
  valueB: number;
  delta: number;
  /** Percentage change (positive = increased) */
  percentChange: number | null;
  direction: ChangeDirection;
  severity: Severity;
  description: string;
}

export interface BandComparison {
  band: string;
  energyA: number;
  energyB: number;
  deltaDb: number;
}

export interface FrequencyResponseDelta {
  freqHz: number;
  magnitudeA: number;
  magnitudeB: number;
  deltaDb: number;
}

export interface ComparisonSummary {
  improved: number;
  degraded: number;
  unchanged: number;
  criticalDegradations: string[];
  suggestedActions: string[];
}

export interface ComparisonResult {
  labelA: string;
  labelB: string;
  deltas: MetricDelta[];
  bandComparison: BandComparison[];
  frequencyResponseDelta: FrequencyResponseDelta[];
  summary: ComparisonSummary;
}

// ---------------------------------------------------------------------------
// Regression thresholds
// ---------------------------------------------------------------------------

interface Threshold {
  /** Maximum allowed delta before flagging as degradation */
  maxDelta: number;
  /** Direction: 'higher_better' or 'lower_better' */
  direction: 'higher_better' | 'lower_better' | 'neutral';
  /** Human-readable unit */
  unit: string;
  /** Use absolute delta (not percentage) */
  absolute: boolean;
}

const THRESHOLDS: Record<string, Threshold> = {
  integratedLufs: { maxDelta: 1.0, direction: 'neutral', unit: 'LU', absolute: true },
  spectralCentroid: { maxDelta: 10, direction: 'neutral', unit: '%', absolute: false },
  clippingPercent: { maxDelta: 0.001, direction: 'lower_better', unit: '%', absolute: true },
  dynamicRange: { maxDelta: 2.0, direction: 'higher_better', unit: 'dB', absolute: true },
  stereoCorrelation: { maxDelta: 0.1, direction: 'higher_better', unit: '', absolute: true },
  crestFactor: { maxDelta: 1.0, direction: 'higher_better', unit: '', absolute: true },
  spectralFlatness: { maxDelta: 0.05, direction: 'neutral', unit: '', absolute: true },
  harmonicToNoiseRatio: { maxDelta: 3.0, direction: 'higher_better', unit: 'dB', absolute: true },
  averageAttackMs: { maxDelta: 20, direction: 'neutral', unit: '%', absolute: false },
  peakDbfs: { maxDelta: 1.0, direction: 'neutral', unit: 'dB', absolute: true },
  rmsDbfs: { maxDelta: 1.0, direction: 'neutral', unit: 'dB', absolute: true },
};

// ---------------------------------------------------------------------------
// Core comparison
// ---------------------------------------------------------------------------

/**
 * Compare two sets of audio metrics and produce a structured report.
 */
export function compareMetrics(
  metricsA: AudioMetrics,
  metricsB: AudioMetrics,
  labelA: string = 'A',
  labelB: string = 'B',
): ComparisonResult {
  const deltas: MetricDelta[] = [];

  // Scalar metrics
  const scalarMetrics: { key: keyof AudioMetrics; label: string }[] = [
    { key: 'integratedLufs', label: 'Integrated LUFS' },
    { key: 'peakDbfs', label: 'Peak (dBFS)' },
    { key: 'rmsDbfs', label: 'RMS (dBFS)' },
    { key: 'dynamicRangeDb', label: 'Dynamic Range (dB)' },
    { key: 'crestFactor', label: 'Crest Factor' },
    { key: 'spectralCentroidHz', label: 'Spectral Centroid (Hz)' },
    { key: 'spectralRolloffHz', label: 'Spectral Rolloff (Hz)' },
    { key: 'spectralFlatness', label: 'Spectral Flatness' },
    { key: 'clippingPercent', label: 'Clipping %' },
    { key: 'onsetCount', label: 'Onset Count' },
    { key: 'averageAttackMs', label: 'Avg Attack (ms)' },
    { key: 'stereoCorrelation', label: 'Stereo Correlation' },
    { key: 'stereoWidth', label: 'Stereo Width' },
    { key: 'harmonicToNoiseRatio', label: 'HNR (dB)' },
  ];

  for (const { key, label } of scalarMetrics) {
    const a = metricsA[key];
    const b = metricsB[key];
    if (typeof a !== 'number' || typeof b !== 'number') continue;
    if (!isFinite(a) || !isFinite(b)) continue;

    const delta = b - a;
    const pct = a !== 0 ? (delta / Math.abs(a)) * 100 : null;
    const threshold = THRESHOLDS[key];

    let direction: ChangeDirection = 'unchanged';
    let severity: Severity = 'info';

    if (threshold) {
      const absDelta = threshold.absolute ? Math.abs(delta) : (pct !== null ? Math.abs(pct) : 0);
      const exceedsThreshold = absDelta > threshold.maxDelta;

      if (exceedsThreshold) {
        if (threshold.direction === 'higher_better') {
          direction = delta > 0 ? 'improved' : 'degraded';
        } else if (threshold.direction === 'lower_better') {
          direction = delta < 0 ? 'improved' : 'degraded';
        } else {
          // Neutral — any significant shift is a warning
          direction = 'degraded';
        }
        severity = direction === 'degraded' ? (absDelta > threshold.maxDelta * 2 ? 'critical' : 'warning') : 'info';
      }
    }

    deltas.push({
      metric: label,
      valueA: a,
      valueB: b,
      delta,
      percentChange: pct,
      direction,
      severity,
      description: formatDeltaDescription(label, a, b, delta, threshold),
    });
  }

  // Per-band energy comparison
  const bandComparison: BandComparison[] = [];
  if (metricsA.bandEnergy && metricsB.bandEnergy) {
    for (const band of BAND_NAMES) {
      const eA = metricsA.bandEnergy[band] ?? 0;
      const eB = metricsB.bandEnergy[band] ?? 0;
      // bandEnergy values are already in dB, so delta is simply B - A
      const deltaDb = eB - eA;
      bandComparison.push({ band, energyA: eA, energyB: eB, deltaDb });
    }
  }

  // Frequency response comparison
  const frequencyResponseDelta: FrequencyResponseDelta[] = [];
  if (metricsA.frequencyResponse && metricsB.frequencyResponse) {
    const lenA = metricsA.frequencyResponse.length;
    const lenB = metricsB.frequencyResponse.length;
    const len = Math.min(lenA, lenB);
    for (let i = 0; i < len; i++) {
      const pA = metricsA.frequencyResponse[i];
      const pB = metricsB.frequencyResponse[i];
      const freqHz = (pA.freqHz + pB.freqHz) / 2;
      // magnitudeDb values are already in dB, so delta is simply B - A
      const deltaDb = pB.magnitudeDb - pA.magnitudeDb;
      frequencyResponseDelta.push({
        freqHz,
        magnitudeA: pA.magnitudeDb,
        magnitudeB: pB.magnitudeDb,
        deltaDb,
      });
    }
  }

  // Summary
  const improved = deltas.filter((d) => d.direction === 'improved').length;
  const degraded = deltas.filter((d) => d.direction === 'degraded').length;
  const unchanged = deltas.filter((d) => d.direction === 'unchanged').length;
  const criticalDegradations = deltas
    .filter((d) => d.severity === 'critical')
    .map((d) => d.metric);
  const suggestedActions = generateSuggestedActions(deltas, bandComparison);

  return {
    labelA,
    labelB,
    deltas,
    bandComparison,
    frequencyResponseDelta,
    summary: { improved, degraded, unchanged, criticalDegradations, suggestedActions },
  };
}

// ---------------------------------------------------------------------------
// Report formatting
// ---------------------------------------------------------------------------

/**
 * Format comparison as human-readable text.
 */
export function formatComparisonReport(result: ComparisonResult): string {
  const lines: string[] = [];

  lines.push(`=== Audio Comparison: ${result.labelA} vs ${result.labelB} ===`);
  lines.push('');

  // Scalar deltas table
  lines.push('--- Metric Deltas ---');
  lines.push(
    `${'Metric'.padEnd(25)} ${'A'.padStart(10)} ${'B'.padStart(10)} ${'Delta'.padStart(10)} ${'Status'.padStart(10)}`
  );
  lines.push('-'.repeat(70));

  for (const d of result.deltas) {
    const status = d.direction === 'unchanged' ? '  '
      : d.direction === 'improved' ? (d.severity === 'info' ? '+' : '++')
      : d.severity === 'critical' ? '!!' : '! ';
    const aStr = formatValue(d.valueA);
    const bStr = formatValue(d.valueB);
    const deltaStr = d.delta >= 0 ? `+${formatValue(d.delta)}` : formatValue(d.delta);
    lines.push(
      `${d.metric.padEnd(25)} ${aStr.padStart(10)} ${bStr.padStart(10)} ${deltaStr.padStart(10)} ${status.padStart(10)}`
    );
  }

  // Band comparison
  if (result.bandComparison.length > 0) {
    lines.push('');
    lines.push('--- Per-Band Energy (dB change) ---');
    for (const bc of result.bandComparison) {
      const bar = bc.deltaDb >= 0
        ? '+'.repeat(Math.min(Math.round(Math.abs(bc.deltaDb)), 20))
        : '-'.repeat(Math.min(Math.round(Math.abs(bc.deltaDb)), 20));
      lines.push(`  ${bc.band.padEnd(14)} ${bc.deltaDb >= 0 ? '+' : ''}${bc.deltaDb.toFixed(1)} dB  ${bar}`);
    }
  }

  // Summary
  lines.push('');
  lines.push('--- Summary ---');
  lines.push(`Improved: ${result.summary.improved}  Degraded: ${result.summary.degraded}  Unchanged: ${result.summary.unchanged}`);

  if (result.summary.criticalDegradations.length > 0) {
    lines.push(`CRITICAL degradations: ${result.summary.criticalDegradations.join(', ')}`);
  }

  if (result.summary.suggestedActions.length > 0) {
    lines.push('');
    lines.push('Suggested actions:');
    for (const action of result.summary.suggestedActions) {
      lines.push(`  - ${action}`);
    }
  }

  return lines.join('\n');
}

/**
 * Format comparison as JSON (for LLM consumption or programmatic use).
 */
export function formatComparisonJson(result: ComparisonResult): string {
  return JSON.stringify(result, null, 2);
}

// ---------------------------------------------------------------------------
// Regression checking
// ---------------------------------------------------------------------------

export interface RegressionCheck {
  passed: boolean;
  failures: { metric: string; delta: number; threshold: number; description: string }[];
}

/**
 * Check whether B has regressed relative to A beyond defined thresholds.
 */
export function checkRegression(
  metricsA: AudioMetrics,
  metricsB: AudioMetrics,
): RegressionCheck {
  const result = compareMetrics(metricsA, metricsB, 'baseline', 'current');
  const failures: RegressionCheck['failures'] = [];

  for (const d of result.deltas) {
    if (d.direction === 'degraded' && (d.severity === 'critical' || d.severity === 'warning')) {
      const thresholdKey = Object.entries(THRESHOLDS).find(
        ([_, t]) => d.metric.toLowerCase().includes(_.toLowerCase().replace(/([A-Z])/g, ' $1').toLowerCase())
      );
      failures.push({
        metric: d.metric,
        delta: d.delta,
        threshold: thresholdKey ? thresholdKey[1].maxDelta : 0,
        description: d.description,
      });
    }
  }

  return { passed: failures.length === 0, failures };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatValue(v: number): string {
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (Math.abs(v) >= 1) return v.toFixed(1);
  if (Math.abs(v) >= 0.001) return v.toFixed(3);
  return v.toExponential(2);
}

function formatDeltaDescription(
  label: string,
  a: number,
  b: number,
  delta: number,
  threshold?: Threshold,
): string {
  const dir = delta > 0 ? 'increased' : delta < 0 ? 'decreased' : 'unchanged';
  const absDelta = Math.abs(delta);
  const unit = threshold?.unit || '';
  return `${label} ${dir} by ${formatValue(absDelta)}${unit ? ' ' + unit : ''} (${formatValue(a)} → ${formatValue(b)})`;
}

function generateSuggestedActions(
  deltas: MetricDelta[],
  bandComparison: BandComparison[],
): string[] {
  const actions: string[] = [];

  for (const d of deltas) {
    if (d.severity !== 'critical' && d.severity !== 'warning') continue;
    if (d.direction !== 'degraded') continue;

    if (d.metric.includes('Clipping')) {
      actions.push('Reduce final gain or add limiting to prevent clipping');
    }
    if (d.metric.includes('LUFS')) {
      actions.push(`LUFS shifted by ${Math.abs(d.delta).toFixed(1)} LU — check loudness normalization`);
    }
    if (d.metric.includes('Dynamic Range')) {
      actions.push('Dynamic range compressed — check gain envelopes and normalization');
    }
    if (d.metric.includes('Stereo Correlation')) {
      actions.push('Stereo correlation dropped — check pan processing for phase issues');
    }
    if (d.metric.includes('Crest Factor')) {
      actions.push('Transient punch reduced — check limiter/normalization settings');
    }
    if (d.metric.includes('HNR')) {
      actions.push('Signal quality degraded — check for noise introduced by processing');
    }
  }

  // Band-level suggestions
  for (const bc of bandComparison) {
    if (Math.abs(bc.deltaDb) > 3) {
      const dir = bc.deltaDb > 0 ? 'boosted' : 'cut';
      actions.push(`${bc.band} band ${dir} by ${Math.abs(bc.deltaDb).toFixed(1)} dB — check EQ/filter settings`);
    }
  }

  return actions;
}
