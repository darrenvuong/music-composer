# Audio Quality Analysis Guide

Automated tooling for measuring, comparing, and improving audio quality across the frontend and backend rendering pipelines.

## Quick Start

```bash
# Analyze a single audio file (WAV, WebM, MP3, OGG, FLAC)
npx tsx scripts/compare-renders.ts --a export.wav --b export.webm

# Render all test compositions through the backend pipeline
npx tsx scripts/render-test-compositions.ts --soundfonts-dir /path/to/soundfonts --output-dir ./test-renders

# Rank all instruments by quality
npx tsx scripts/analyze-instruments.ts --soundfonts-dir /path/to/soundfonts
```

## Tools Overview

| Script | Purpose |
|--------|---------|
| `compare-renders.ts` | A/B comparison of two audio files |
| `render-test-compositions.ts` | Render standardized test compositions through backend |
| `analyze-instruments.ts` | Per-instrument quality ranking |
| `compare-pipelines.ts` | Cross-composition analysis matrix |
| `update-golden-metrics.ts` | Save regression baseline metrics |
| `calibrate-backend-gains.ts` | Auto-calibrate per-instrument gain values |

---

## Analyzing a Single File

Any audio format is accepted (WAV, WebM, MP3, OGG, FLAC). Files are automatically converted to 48kHz 32-bit WAV via ffmpeg before analysis.

The `analyzeAudio()` function in `packages/audio-renderer/src/audioMetrics.ts` computes 20+ metrics from a WAV buffer:

| Metric | What it measures |
|--------|-----------------|
| **Peak / RMS (dBFS)** | Signal level |
| **Dynamic Range** | Peak-to-RMS difference |
| **Crest Factor** | Transient punch (peak/RMS ratio) |
| **Clipping %** | Percentage of samples at ±1.0 |
| **Integrated LUFS** | Perceptual loudness (ITU-R BS.1770-4) |
| **Spectral Centroid** | Brightness (Hz) |
| **Spectral Rolloff** | High-frequency extent (Hz) |
| **Spectral Flatness** | Tonal vs noisy (0=tonal, 1=noise) |
| **Per-Band Energy** | EQ balance across 6 frequency bands |
| **Spectral Contrast** | Harmonic richness per band |
| **Frequency Response** | Full tonal balance curve (~256 points) |
| **Spectral Flux** | Attack/release character over time |
| **Avg Attack Time** | Onset sharpness (ms) |
| **Stereo Correlation** | L/R phase relationship (-1 to +1) |
| **Stereo Width** | Stereo image breadth (0 to 1) |
| **HNR** | Harmonic-to-noise ratio (dB) — sample quality |
| **Onset Count** | Number of detected note attacks |

### Frequency Bands

| Band | Range |
|------|-------|
| Sub-bass | 20–60 Hz |
| Bass | 60–250 Hz |
| Low-mid | 250–2000 Hz |
| High-mid | 2000–4000 Hz |
| Presence | 4000–6000 Hz |
| Brilliance | 6000–20000 Hz |

---

## Comparing Two Files

```bash
# Human-readable report
npx tsx scripts/compare-renders.ts --a before.wav --b after.mp3

# JSON output (for LLM analysis)
npx tsx scripts/compare-renders.ts --a frontend.webm --b backend.mp3 --json

# Custom labels
npx tsx scripts/compare-renders.ts \
  --a frontend.webm --b backend.mp3 \
  --label-a "Frontend v2" --label-b "Backend v3" \
  --output comparison.txt
```

The comparison report includes:
- Per-metric delta table with improvement/degradation flags
- Per-band energy difference (dB)
- Suggested actions for critical issues
- Exit code 1 if critical degradations detected

### Regression Thresholds

| Metric | Max Allowed Change | Rationale |
|--------|-------------------|-----------|
| LUFS | ±1.0 LU | Loudness shouldn't drift |
| Spectral Centroid | ±10% | Brightness stability |
| Clipping | +0.1% | New clipping is bad |
| Dynamic Range | -2 dB | Don't crush dynamics |
| Stereo Correlation | -0.1 | Detect mono collapse |
| Crest Factor | -1.0 | Detect transient smashing |

---

## Running Test Compositions

9 standardized compositions targeting specific quality dimensions:

| Composition | Tests |
|-------------|-------|
| `solo-piano-scales` | Basic rendering, attack, decay |
| `solo-piano-chords` | Polyphony, stereo width |
| `solo-piano-dynamics` | Velocity curve, dynamic range |
| `orchestral-tutti` | Multi-instrument balance |
| `sustained-pads` | Reverb tail, noise floor |
| `staccato-passage` | Attack preservation, transients |
| `wide-dynamic-range` | Dynamic envelope accuracy |
| `stereo-test` | Stereo positioning (bass + piccolo) |
| `full-mix` | Complete pipeline (piano + strings + brass) |

### Render all

```bash
npx tsx scripts/render-test-compositions.ts \
  --soundfonts-dir /path/to/soundfonts \
  --output-dir ./test-renders
```

Output per composition: `<name>.wav` + `<name>-metrics.json`

### Render with intermediate stage capture

```bash
npx tsx scripts/render-test-compositions.ts \
  --soundfonts-dir /path/to/soundfonts \
  --output-dir ./test-renders \
  --intermediates
```

This saves WAV + metrics at each of the 9 pipeline stages:

1. **sfizz-raw** — Raw sfizz render (no processing)
2. **gain** — After per-instrument gain normalization
3. **pan** — After stereo pan envelope
4. **volume-cc** — After CC7/CC11 gain envelopes
5. **reverb** — After per-stem reverb
6. **mix** — After mixing all stems
7. **high-shelf** — After high shelf EQ (+2 dB @ 4 kHz)
8. **lufs-norm** — After LUFS normalization (-9 LUFS target)
9. **loudness-boost** — After final loudness boost (×1.334)

Use this to pinpoint exactly where a problem is introduced.

### Render a single composition

```bash
npx tsx scripts/render-test-compositions.ts \
  --soundfonts-dir /path/to/soundfonts \
  --output-dir ./test-renders \
  --composition solo-piano-dynamics \
  --intermediates
```

---

## Per-Instrument Analysis

Renders each of the 128+ backend instruments and ranks them by quality:

```bash
npx tsx scripts/analyze-instruments.ts \
  --soundfonts-dir /path/to/soundfonts \
  --output-dir ./instrument-analysis
```

Produces ranked tables:
- **Noisiest** — highest spectral flatness (compression artifacts, poor samples)
- **Weakest attacks** — lowest crest factor (mushy transients)
- **Lowest quality** — lowest HNR (noise, artifacts)
- **Dullest / Brightest** — spectral centroid extremes
- **Loudest / Quietest** — LUFS extremes (gain calibration issues)

Output: per-instrument metrics JSON + `summary.json` with key metrics for all instruments.

### Single instrument

```bash
npx tsx scripts/analyze-instruments.ts \
  --soundfonts-dir /path/to/soundfonts \
  --instrument violin
```

---

## Cross-Pipeline Comparison

Compare metrics across all test compositions in a single run:

```bash
npx tsx scripts/compare-pipelines.ts \
  --soundfonts-dir /path/to/soundfonts \
  --output-dir ./pipeline-comparison
```

Or compare two specific compositions:

```bash
npx tsx scripts/compare-pipelines.ts \
  --soundfonts-dir /path/to/soundfonts \
  --a solo-piano-scales --b full-mix
```

---

## Frontend vs Backend Comparison

Since the frontend renders in the browser (smplr + Web Audio API), automated frontend rendering requires a browser. The manual workflow:

1. Open the app, load a composition
2. Click "Record Frontend Mix" → downloads WebM
3. Export the same composition from backend → downloads MP3/WAV
4. Compare:

```bash
npx tsx scripts/compare-renders.ts \
  --a ~/Downloads/frontend.webm \
  --b ~/Downloads/backend.mp3 \
  --label-a "Frontend" --label-b "Backend"
```

---

## Regression Testing

### Update golden baseline

After tuning audio and confirming quality is good:

```bash
npx tsx scripts/update-golden-metrics.ts --soundfonts-dir /path/to/soundfonts
```

This saves metrics JSON for each test composition to `packages/audio-renderer/src/__tests__/golden/`.

### Check for regressions

The `checkRegression()` function in `audioComparison.ts` compares current metrics against the golden baseline and flags any metric that exceeds the defined thresholds.

```typescript
import { checkRegression } from 'audio-renderer';

const result = checkRegression(goldenMetrics, currentMetrics);
if (!result.passed) {
  console.error('Regression detected:', result.failures);
}
```

---

## Reading the Reports

### What "good" values look like

| Metric | Typical Good Range | Red Flags |
|--------|-------------------|-----------|
| LUFS | -9 to -11 | Below -14 (too quiet) or above -6 (too loud) |
| Peak | -1 to -3 dBFS | 0 dBFS (clipping) |
| Crest Factor | 4–12 | Below 3 (over-compressed) |
| Spectral Flatness | 0.001–0.05 | Above 0.1 (very noisy) |
| HNR | 10–30 dB | Below 5 dB (poor sample quality) |
| Stereo Correlation | 0.3–0.9 | Below 0 (phase issues), above 0.99 (mono) |
| Clipping | 0% | Above 0.1% (audible distortion) |

### Common patterns

| Symptom | Likely Cause |
|---------|-------------|
| High spectral flatness + low HNR | Noisy instrument samples |
| Low crest factor + low dynamic range | Over-compression from normalization |
| LUFS shift after code change | Gain or normalization constants changed |
| Stereo correlation near 1.0 | Pan processing not working |
| High-mid band boosted 3+ dB | High shelf EQ too aggressive |
| Centroid dropped 200+ Hz | Reverb or EQ darkening the mix |

---

## Tuning Workflow

1. **Baseline**: Run test compositions, save metrics
2. **Identify**: Find worst metric or instrument
3. **Adjust**: Change a single config value in `audioConfig.ts`
4. **Re-render**: Run the affected test composition
5. **Compare**: `compare-renders.ts --a before.wav --b after.wav`
6. **Verify**: Check no regressions in other metrics
7. **Commit**: Save new golden baseline if improved

### Config files

- Backend: `packages/audio-renderer/src/audioConfig.ts`
- Frontend: `packages/audio-bridge/src/audioConfig.ts`

Key constants: `REVERB_DECAY`, `REVERB_WET_MIX`, `HIGH_SHELF_GAIN_DB`, `HIGH_SHELF_FREQUENCY`, `FINAL_LOUDNESS_BOOST`, `LUFS_TARGET`, `STEREO_PAN_RANGE`, `DEFAULT_VELOCITY_CURVE`, `BACKEND_INSTRUMENT_GAIN`.

---

## Feeding Reports to Claude

The JSON output from all tools is designed for LLM analysis. Feed it to Claude for diagnosis:

```bash
# Generate JSON report
npx tsx scripts/compare-renders.ts --a before.wav --b after.wav --json --output report.json

# Then paste report.json contents into Claude with:
# "Here's an audio quality comparison report. What are the most significant
#  differences and what should I adjust to improve the quality?"
```

The `suggestedActions` field in comparison reports provides machine-readable improvement hints.

### Useful prompts for Claude

- "This instrument has spectral flatness 0.12 and HNR 4.2 dB. Is the sample quality acceptable?"
- "Comparing these two renders, the high-mid band increased by 4.2 dB. Is this an improvement or degradation for piano?"
- "Here are metrics for all 9 test compositions. Which one exposes the most quality issues in our pipeline?"

---

## Prerequisites

- **ffmpeg**: Required for format conversion, LUFS measurement, mixing, EQ
- **sfizz_render**: Required for backend rendering (install sfizz or use Docker)
- **Node.js + pnpm**: For running tsx scripts

All scripts check for prerequisites and print clear error messages if missing.
