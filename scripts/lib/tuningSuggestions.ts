/**
 * Tuning suggestion engine for automated audio quality analysis.
 *
 * Analyzes metrics across multiple compositions and produces rule-based
 * tuning recommendations. Frontend and backend suggestions reference
 * their respective audioConfig constants — never cross-referencing.
 */

import type { AudioMetrics } from '../../packages/audio-renderer/src/audioMetrics';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Pipeline = 'backend' | 'frontend';

export interface TuningSuggestion {
  /** Which config constant to adjust */
  constant: string;
  /** Which audioConfig file this lives in */
  configFile: 'audio-bridge' | 'audio-renderer';
  /** Human-readable suggestion */
  message: string;
  /** Severity: 'critical' (must fix), 'warning' (should fix), 'info' (nice to fix) */
  severity: 'critical' | 'warning' | 'info';
  /** Which metric triggered this */
  trigger: string;
  /** Current observed value */
  observedValue: number;
}

export interface CrossCompositionStats {
  mean: number;
  stddev: number;
  min: number;
  max: number;
  values: number[];
}

export interface TuningReport {
  pipeline: Pipeline;
  timestamp: string;
  compositions: CompositionMetricsSummary[];
  aggregates: Record<string, CrossCompositionStats>;
  suggestions: TuningSuggestion[];
  targetRanges: Record<string, { min: number; max: number }>;
  converged: boolean;
}

export interface CompositionMetricsSummary {
  name: string;
  integratedLufs: number | null;
  peakDbfs: number | null;
  rmsDbfs: number | null;
  dynamicRangeDb: number | null;
  crestFactor: number | null;
  spectralCentroidHz: number | null;
  spectralFlatness: number | null;
  clippingPercent: number | null;
  stereoWidth: number | null;
  stereoCorrelation: number | null;
  harmonicToNoiseRatio: number | null;
  onsetCount: number | null;
  averageAttackMs: number | null;
}

// ---------------------------------------------------------------------------
// Target Ranges
// ---------------------------------------------------------------------------

export const TARGET_RANGES: Record<string, { min: number; max: number }> = {
  integratedLufs: { min: -14, max: -8 },
  clippingPercent: { min: 0, max: 0.0005 },
  crestFactor: { min: 1.3, max: 8.0 },    // Piano naturally has high crest factor (5-7)
  dynamicRangeDb: { min: 8, max: 25 },
  spectralCentroidHz: { min: 1000, max: 3500 },  // Piano centroid naturally ~1000-1300 Hz
  stereoWidth: { min: 0.05, max: 0.9 },    // Stereo piano recordings are naturally wide
  harmonicToNoiseRatio: { min: 0, max: Infinity },  // Piano has inharmonic content (hammer noise)
  averageAttackMs: { min: 0, max: 50 },
};

// ---------------------------------------------------------------------------
// Metric Extraction
// ---------------------------------------------------------------------------

export function extractSummary(name: string, m: AudioMetrics): CompositionMetricsSummary {
  return {
    name,
    integratedLufs: m.integratedLufs ?? null,
    peakDbfs: m.peakDbfs ?? null,
    rmsDbfs: m.rmsDbfs ?? null,
    dynamicRangeDb: m.dynamicRangeDb ?? null,
    crestFactor: m.crestFactor ?? null,
    spectralCentroidHz: m.spectralCentroidHz ?? null,
    spectralFlatness: m.spectralFlatness ?? null,
    clippingPercent: m.clippingPercent ?? null,
    stereoWidth: m.stereoWidth ?? null,
    stereoCorrelation: m.stereoCorrelation ?? null,
    harmonicToNoiseRatio: m.harmonicToNoiseRatio ?? null,
    onsetCount: m.onsetCount ?? null,
    averageAttackMs: m.averageAttackMs ?? null,
  };
}

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

function computeStats(values: number[]): CrossCompositionStats {
  if (values.length === 0) {
    return { mean: 0, stddev: 0, min: 0, max: 0, values: [] };
  }
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return {
    mean,
    stddev: Math.sqrt(variance),
    min: Math.min(...values),
    max: Math.max(...values),
    values,
  };
}

export function computeAggregates(
  summaries: CompositionMetricsSummary[]
): Record<string, CrossCompositionStats> {
  const keys: (keyof CompositionMetricsSummary)[] = [
    'integratedLufs', 'peakDbfs', 'rmsDbfs', 'dynamicRangeDb',
    'crestFactor', 'spectralCentroidHz', 'spectralFlatness',
    'clippingPercent', 'stereoWidth', 'stereoCorrelation',
    'harmonicToNoiseRatio', 'onsetCount', 'averageAttackMs',
  ];

  const result: Record<string, CrossCompositionStats> = {};
  for (const key of keys) {
    const values = summaries
      .map(s => s[key] as number | null)
      .filter((v): v is number => v !== null && v !== undefined && isFinite(v));
    result[key] = computeStats(values);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Suggestion Engine
// ---------------------------------------------------------------------------

export function generateSuggestions(
  aggregates: Record<string, CrossCompositionStats>,
  pipeline: Pipeline,
): TuningSuggestion[] {
  const suggestions: TuningSuggestion[] = [];
  const configFile = pipeline === 'backend' ? 'audio-renderer' as const : 'audio-bridge' as const;

  const get = (key: string): number | null => {
    const stats = aggregates[key];
    if (!stats || stats.values.length === 0) return null;
    return stats.mean;
  };

  const clipping = get('clippingPercent');
  const lufs = get('integratedLufs');
  const centroid = get('spectralCentroidHz');
  const dynRange = get('dynamicRangeDb');
  const width = get('stereoWidth');
  const crest = get('crestFactor');
  const hnr = get('harmonicToNoiseRatio');

  // --- Clipping ---
  if (clipping !== null && clipping > 0.0005) {
    if (pipeline === 'backend') {
      suggestions.push({
        constant: 'FINAL_LOUDNESS_BOOST',
        configFile,
        message: `Mean clipping ${(clipping * 100).toFixed(3)}% — reduce FINAL_LOUDNESS_BOOST`,
        severity: 'critical',
        trigger: 'clippingPercent',
        observedValue: clipping,
      });
    } else {
      suggestions.push({
        constant: 'INSTRUMENT_GAIN (check highest values)',
        configFile,
        message: `Mean clipping ${(clipping * 100).toFixed(3)}% — reduce highest INSTRUMENT_GAIN values`,
        severity: 'critical',
        trigger: 'clippingPercent',
        observedValue: clipping,
      });
    }
  }

  // --- Loudness ---
  // Note: Frontend stem export has no post-render loudness normalization.
  // DEFAULT_PLAYBACK_VELOCITY only affects real-time playback, NOT offline rendering.
  // Frontend loudness is determined by INSTRUMENT_GAIN values and the velocity curve.
  if (lufs !== null && lufs < -14) {
    if (pipeline === 'backend') {
      suggestions.push({
        constant: 'LUFS_TARGET',
        configFile,
        message: `Mean LUFS ${lufs.toFixed(1)} is too quiet — increase LUFS_TARGET`,
        severity: 'warning',
        trigger: 'integratedLufs',
        observedValue: lufs,
      });
    } else {
      suggestions.push({
        constant: 'INSTRUMENT_GAIN',
        configFile,
        message: `Mean LUFS ${lufs.toFixed(1)} is too quiet — increase INSTRUMENT_GAIN values for quiet instruments`,
        severity: 'info',
        trigger: 'integratedLufs',
        observedValue: lufs,
      });
    }
  }
  if (lufs !== null && lufs > -6) {
    if (pipeline === 'backend') {
      suggestions.push({
        constant: 'FINAL_LOUDNESS_BOOST',
        configFile,
        message: `Mean LUFS ${lufs.toFixed(1)} is too loud — reduce FINAL_LOUDNESS_BOOST`,
        severity: 'warning',
        trigger: 'integratedLufs',
        observedValue: lufs,
      });
    } else {
      suggestions.push({
        constant: 'INSTRUMENT_GAIN',
        configFile,
        message: `Mean LUFS ${lufs.toFixed(1)} is too loud — reduce INSTRUMENT_GAIN values for loud instruments`,
        severity: 'warning',
        trigger: 'integratedLufs',
        observedValue: lufs,
      });
    }
  }

  // --- Spectral balance ---
  if (centroid !== null && centroid < 1200) {
    const constant = pipeline === 'backend' ? 'HIGH_SHELF_GAIN_DB' : 'REVERB_WET_MIX';
    const action = pipeline === 'backend'
      ? 'increase HIGH_SHELF_GAIN_DB for brightness'
      : 'reduce REVERB_WET_MIX (reverb may be darkening the mix)';
    suggestions.push({
      constant,
      configFile,
      message: `Mean spectral centroid ${centroid.toFixed(0)} Hz is low — ${action}`,
      severity: 'warning',
      trigger: 'spectralCentroidHz',
      observedValue: centroid,
    });
  }
  if (centroid !== null && centroid > 4000) {
    const constant = pipeline === 'backend' ? 'HIGH_SHELF_GAIN_DB' : 'REVERB_WET_MIX';
    const action = pipeline === 'backend'
      ? 'reduce HIGH_SHELF_GAIN_DB to avoid harshness'
      : 'increase REVERB_WET_MIX to soften the mix';
    suggestions.push({
      constant,
      configFile,
      message: `Mean spectral centroid ${centroid.toFixed(0)} Hz is high — ${action}`,
      severity: 'warning',
      trigger: 'spectralCentroidHz',
      observedValue: centroid,
    });
  }

  // --- Dynamics ---
  if (dynRange !== null && dynRange < 6) {
    suggestions.push({
      constant: pipeline === 'backend' ? 'LUFS_TARGET' : 'INSTRUMENT_GAIN',
      configFile,
      message: `Dynamic range ${dynRange.toFixed(1)} dB is crushed — review velocity curve and normalization`,
      severity: 'warning',
      trigger: 'dynamicRangeDb',
      observedValue: dynRange,
    });
  }

  // --- Stereo ---
  if (width !== null && width < 0.05) {
    suggestions.push({
      constant: 'STEREO_PAN_RANGE',
      configFile,
      message: `Stereo width ${width.toFixed(3)} is essentially mono — increase STEREO_PAN_RANGE`,
      severity: 'info',
      trigger: 'stereoWidth',
      observedValue: width,
    });
  }

  // --- Crest factor ---
  if (crest !== null && crest < 1.2) {
    suggestions.push({
      constant: pipeline === 'backend' ? 'FINAL_LOUDNESS_BOOST' : 'INSTRUMENT_GAIN',
      configFile,
      message: `Crest factor ${crest.toFixed(2)} indicates over-compression — check normalization chain`,
      severity: 'warning',
      trigger: 'crestFactor',
      observedValue: crest,
    });
  }

  // --- HNR ---
  if (hnr !== null && hnr < 10 && hnr > 0) {
    suggestions.push({
      constant: pipeline === 'backend' ? 'REVERB_WET_MIX' : 'REVERB_WET_MIX',
      configFile,
      message: `HNR ${hnr.toFixed(1)} dB is low — possible noise or excessive reverb`,
      severity: 'info',
      trigger: 'harmonicToNoiseRatio',
      observedValue: hnr,
    });
  }

  return suggestions;
}

// ---------------------------------------------------------------------------
// Convergence Check
// ---------------------------------------------------------------------------

export function checkConvergence(aggregates: Record<string, CrossCompositionStats>): boolean {
  let hasData = false;
  for (const [key, range] of Object.entries(TARGET_RANGES)) {
    const stats = aggregates[key];
    if (!stats || stats.values.length === 0) continue;
    hasData = true;
    if (stats.mean < range.min || stats.mean > range.max) return false;
  }
  return hasData;
}

// ---------------------------------------------------------------------------
// Report Formatting
// ---------------------------------------------------------------------------

export function formatTextReport(report: TuningReport): string {
  const lines: string[] = [];

  lines.push(`=== Audio Quality Report (${report.pipeline}) ===`);
  lines.push(`Generated: ${report.timestamp}`);
  lines.push(`Compositions: ${report.compositions.length}`);
  lines.push(`Converged: ${report.converged ? 'YES' : 'NO'}`);
  lines.push('');

  // Per-composition table
  lines.push('--- Per-Composition Metrics ---');
  lines.push(
    'Name'.padEnd(35) +
    'LUFS'.padStart(8) +
    'Peak'.padStart(8) +
    'Clip%'.padStart(8) +
    'Crest'.padStart(8) +
    'DynRng'.padStart(8) +
    'Centroid'.padStart(10) +
    'Width'.padStart(8) +
    'HNR'.padStart(8)
  );
  for (const c of report.compositions) {
    lines.push(
      c.name.substring(0, 34).padEnd(35) +
      (c.integratedLufs?.toFixed(1) ?? 'N/A').padStart(8) +
      (c.peakDbfs?.toFixed(1) ?? 'N/A').padStart(8) +
      (c.clippingPercent != null ? (c.clippingPercent * 100).toFixed(3) : 'N/A').padStart(8) +
      (c.crestFactor?.toFixed(2) ?? 'N/A').padStart(8) +
      (c.dynamicRangeDb?.toFixed(1) ?? 'N/A').padStart(8) +
      (c.spectralCentroidHz?.toFixed(0) ?? 'N/A').padStart(10) +
      (c.stereoWidth?.toFixed(3) ?? 'N/A').padStart(8) +
      (c.harmonicToNoiseRatio?.toFixed(1) ?? 'N/A').padStart(8)
    );
  }
  lines.push('');

  // Aggregates
  lines.push('--- Cross-Composition Aggregates ---');
  for (const [key, stats] of Object.entries(report.aggregates)) {
    if (stats.values.length === 0) continue;
    const range = TARGET_RANGES[key];
    const inRange = range ? (stats.mean >= range.min && stats.mean <= range.max ? 'OK' : 'OUT') : '  ';
    lines.push(
      `  ${key.padEnd(25)} mean=${stats.mean.toFixed(2).padStart(8)} ` +
      `std=${stats.stddev.toFixed(2).padStart(7)} ` +
      `[${stats.min.toFixed(2)}, ${stats.max.toFixed(2)}] ${inRange}`
    );
  }
  lines.push('');

  // Suggestions
  if (report.suggestions.length > 0) {
    lines.push('--- Tuning Suggestions ---');
    for (const s of report.suggestions) {
      lines.push(`  [${s.severity.toUpperCase()}] ${s.message}`);
      lines.push(`    → Adjust: ${s.constant} in ${s.configFile}/audioConfig.ts`);
    }
  } else {
    lines.push('--- No tuning suggestions (all metrics within target ranges) ---');
  }

  return lines.join('\n');
}
