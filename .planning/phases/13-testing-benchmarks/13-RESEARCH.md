# Phase 13: Testing & Benchmarks - Research

**Researched:** 2026-02-25
**Domain:** Quality assurance, benchmarking, MIDI accuracy evaluation, CI automation
**Confidence:** HIGH (standard stack), MEDIUM (architecture for novel benchmark types)

## Summary

Phase 13 builds a comprehensive quality assurance infrastructure across seven success criteria. The project currently has 974+ tests across 6 packages using a mixed test runner setup (Vitest 4.0.18 for `apps/web` and `creative-input`, Jest 29.7.0 for all other packages). An existing CI pipeline (`.github/workflows/ci.yml`) runs type-check, lint, test, and build on every push/PR to main. Playwright is already configured for e2e screenshot regression tests in `apps/web`.

The core challenge is building **accuracy benchmarks** -- MIDI transcription fidelity, notation rendering correctness, and DAW compatibility -- which are domain-specific problems without standard npm libraries. The mir_eval Python library is the academic standard for MIDI transcription evaluation (precision/recall/F-measure), but there is no JavaScript equivalent. The research concludes that these accuracy metrics should be implemented as lightweight TypeScript modules within the existing test infrastructure, using programmatic MIDI fixtures (already proven in `complex-midi.test.ts`) as ground truth rather than external reference corpora.

**Primary recommendation:** Use Vitest bench (`*.bench.ts` files) for performance benchmarks, extend the existing Jest/Vitest test suites with accuracy assertion modules for MIDI/notation correctness, use Playwright screenshot regression for notation visual accuracy, and enhance the existing CI pipeline with benchmark storage and comparison.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| vitest | 4.0.18 | Bench mode for performance benchmarks | Already in project; `vitest bench` provides `*.bench.ts` files with Tinybench, `--outputJson` for CI comparison |
| jest | 29.7.0 | Unit/integration test runner for 6 packages | Already in project; used by midi-transcriber, midi-exporter, audio-renderer, music-engine, audio-bridge, pdf-exporter |
| @playwright/test | (existing) | Visual regression + e2e notation tests | Already configured in `apps/web` with screenshot diffing |
| @tonejs/midi | 2.0.28 | Programmatic MIDI fixture generation | Already used; proven pattern in `fixtures/generators.ts` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| benchmark-action/github-action-benchmark | latest | CI benchmark history + PR comments | For tracking benchmark results across commits, alert on regressions |
| tinybench | (vitest dep) | Micro-benchmark engine | Used internally by vitest bench -- no separate install needed |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Custom TS accuracy metrics | mir_eval (Python) | mir_eval is the academic standard but requires Python subprocess; custom TS is simpler and avoids polyglot CI |
| vitest bench | codspeed.io | CodSpeed provides more stable CI benchmarks but adds external dependency; vitest bench is sufficient for our needs |
| Playwright screenshots | pixelmatch/jest-image-snapshot | Playwright already has screenshot diffing built in; no need for separate library |
| Programmatic MIDI fixtures | External reference MIDI corpus (MAESTRO, etc.) | MAESTRO is 200+ hours of piano -- massive overkill; programmatic fixtures give precise control over expected values |

**Installation:**
```bash
# No new dependencies for core benchmarks -- use existing vitest, jest, playwright
# Only new addition is the CI GitHub Action for benchmark tracking
```

## Architecture Patterns

### Recommended Project Structure
```
packages/
  midi-transcriber/
    src/__tests__/
      accuracy/                    # NEW: Accuracy benchmark tests
        noteAccuracy.test.ts       # Pitch/onset/offset matching
        keyDetection.test.ts       # Key signature inference accuracy
        rhythmAccuracy.test.ts     # Duration/quantization accuracy
      benchmarks/
        transcription.bench.ts     # NEW: Performance benchmarks
    src/accuracy/                  # NEW: Accuracy metric utilities
      metrics.ts                   # Precision/recall/F1 for notes
      noteMatching.ts              # Onset/offset tolerance matching
  midi-exporter/
    src/__tests__/
      accuracy/
        roundtripAccuracy.test.ts  # Export->reimport fidelity metrics
        dawCompatibility.test.ts   # MIDI format validation
      benchmarks/
        export.bench.ts            # Export performance
  audio-renderer/
    src/__tests__/
      benchmarks/
        rendering.bench.ts         # Render time benchmarks
  music-engine/
    src/__tests__/
      benchmarks/
        pitchUtils.bench.ts        # Pitch calculation performance
apps/
  web/
    e2e/
      notation-accuracy.spec.ts    # NEW: Notation visual regression
      demo-screenshots.spec.ts     # EXISTING: Screenshot baselines
  backend/
    src/__tests__/
      benchmarks/
        exportPipeline.bench.ts    # Full pipeline performance
.github/
  workflows/
    ci.yml                         # Enhanced with benchmark step
    benchmarks.yml                 # NEW: Dedicated benchmark workflow
benchmarks/                        # NEW: Benchmark results storage
  baselines/
    main.json                      # Baseline benchmark results
```

### Pattern 1: MIDI Transcription Accuracy Metrics (TypeScript implementation of mir_eval concepts)

**What:** Implement precision, recall, and F-measure for MIDI note matching, with configurable onset/offset tolerance. This is the standard MIR evaluation approach adapted from the mir_eval Python library into TypeScript.
**When to use:** Every MIDI accuracy test uses these metrics.
**Example:**
```typescript
// packages/midi-transcriber/src/accuracy/metrics.ts
interface NoteEvent {
  midi: number;       // MIDI note number
  onsetSec: number;   // Start time in seconds
  offsetSec: number;  // End time in seconds
  velocity?: number;
}

interface AccuracyResult {
  precision: number;   // 0-1: fraction of estimated notes that are correct
  recall: number;      // 0-1: fraction of reference notes that are found
  fMeasure: number;    // Harmonic mean of precision and recall
  matched: number;     // Count of matched notes
  falsePositives: number;
  falseNegatives: number;
}

/**
 * Match estimated notes to reference notes using onset tolerance.
 * Follows mir_eval transcription evaluation methodology:
 * - Notes match if onset within tolerance AND pitch matches exactly
 * - Offset tolerance optional (50ms default or 20% of duration, whichever larger)
 */
function evaluateNoteAccuracy(
  reference: NoteEvent[],
  estimated: NoteEvent[],
  options?: {
    onsetToleranceSec?: number;   // Default: 0.05 (50ms)
    offsetToleranceSec?: number;  // Default: 0.05 or 20% of duration
    pitchToleranceSemitones?: number; // Default: 0 (exact match)
  }
): AccuracyResult;
```

### Pattern 2: Round-Trip Fidelity Testing

**What:** Composition -> MIDI export -> MIDI parse -> compare against original composition. Measures how much information is preserved through the export/import cycle.
**When to use:** MIDI export accuracy and DAW compatibility testing.
**Example:**
```typescript
// Extend existing roundtrip.test.ts pattern with quantitative metrics
function measureRoundtripFidelity(composition: Composition): {
  noteCountMatch: boolean;
  pitchAccuracy: number;      // Fraction of pitches preserved exactly
  durationAccuracy: number;   // Fraction of durations within tolerance
  tempoPreserved: boolean;
  keySignaturePreserved: boolean;
  timeSigPreserved: boolean;
  overallScore: number;       // Weighted composite 0-1
};
```

### Pattern 3: Vitest Bench for Performance

**What:** `*.bench.ts` files using vitest bench command for performance measurement.
**When to use:** Transcription throughput, export speed, render time.
**Example:**
```typescript
// packages/midi-transcriber/src/__tests__/benchmarks/transcription.bench.ts
import { bench, describe } from 'vitest';
import { transcribeMidi } from '../../transcriber';
import { generateDenseNotesMidi, generateFullOrchestralMidi } from '../fixtures/generators';

describe('Transcription Performance', () => {
  const denseMidi = generateDenseNotesMidi();
  const orchestralMidi = generateFullOrchestralMidi();

  bench('64 16th notes (dense passage)', () => {
    transcribeMidi(denseMidi);
  });

  bench('5-track orchestral', () => {
    transcribeMidi(orchestralMidi);
  });
});
```

### Pattern 4: Notation Visual Regression with Playwright

**What:** Extend existing Playwright screenshot tests to cover notation accuracy, comparing rendered SVG output against known-good baselines.
**When to use:** Verifying VexFlow rendering matches engraving standards.
**Example:**
```typescript
// apps/web/e2e/notation-accuracy.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Notation Rendering Accuracy', () => {
  test('key signature renders correct sharps/flats', async ({ page }) => {
    // Load a composition with specific key signature
    await page.goto('/?demo=feature-test');
    await page.waitForSelector('svg');
    await page.waitForTimeout(500);
    const svgScore = page.locator('svg').first();
    await expect(svgScore).toHaveScreenshot('feature-test-notation.png', {
      animations: 'disabled',
    });
  });
});
```

### Pattern 5: CI Benchmark Tracking with GitHub Actions

**What:** Store benchmark JSON on main, compare PRs against baseline, comment regression warnings.
**When to use:** Every PR that could affect performance.
**Example workflow step:**
```yaml
- name: Run benchmarks
  run: pnpm vitest bench --outputJson benchmarks/current.json
- name: Compare benchmarks
  uses: benchmark-action/github-action-benchmark@v1
  with:
    tool: 'customSmallerIsBetter'
    output-file-path: benchmarks/current.json
    github-token: ${{ secrets.GITHUB_TOKEN }}
    alert-threshold: '150%'
    comment-on-alert: true
```

### Anti-Patterns to Avoid
- **External reference corpus dependency:** Do not depend on large external MIDI corpora (MAESTRO, etc.) for CI tests. They are GB-scale, add download time, and provide less control than programmatic fixtures.
- **Flaky timing benchmarks in CI:** GitHub Actions runners have variable performance. Use relative comparisons (percentage degradation) not absolute thresholds. Consider running benchmarks separately from unit tests.
- **Screenshot tests for every note:** Pixel-perfect notation comparison is fragile across environments. Use a small set of representative compositions (the 7 existing demos), not an exhaustive engraving test suite.
- **Blocking CI on benchmarks:** Benchmark regressions should warn (PR comment) not block. Only unit/integration test failures should block merges.
- **Testing DAW import in CI:** Actual DAW software (Logic, Ableton, Reaper) cannot run in CI. DAW compatibility tests must validate MIDI format correctness programmatically, not by launching DAWs.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Performance benchmarking | Custom timing loops | `vitest bench` (Tinybench) | Handles warmup, statistical analysis, iteration count, percentiles |
| Screenshot comparison | Pixel diff library | Playwright `toHaveScreenshot` | Already configured, handles threshold, cross-browser |
| MIDI file format validation | Byte-level header checks | `@tonejs/midi` parse + structural assertions | Library already handles SMF parsing edge cases |
| CI benchmark history | Custom JSON file management | `benchmark-action/github-action-benchmark` | Handles baseline storage, PR comments, alerts, charts |

**Key insight:** The project already has most infrastructure needed. The work is primarily about writing the right assertions and fixtures, not adding new frameworks.

## Common Pitfalls

### Pitfall 1: Benchmark Noise in CI
**What goes wrong:** Performance benchmarks show random 20-50% variance between CI runs, causing false alerts.
**Why it happens:** GitHub Actions shared runners have variable CPU allocation, memory pressure from concurrent workflows, and cold/warm cache differences.
**How to avoid:** Set alert threshold to 150-200% (not 110%). Use median rather than mean. Run benchmarks in a separate workflow with `runs-on: ubuntu-latest` and avoid concurrent runs. Consider `runs-on: self-hosted` if consistent results matter.
**Warning signs:** Benchmark PR comments that flip between "regression" and "improvement" on consecutive commits with no code changes.

### Pitfall 2: Onset Tolerance Too Tight for MIDI Round-Trip
**What goes wrong:** Round-trip accuracy tests fail because MIDI quantization introduces small timing errors that are musically insignificant.
**Why it happens:** MIDI uses ticks (PPQ=480), so beat positions get quantized. A quarter note at beat 1.333... becomes tick 640 -> 1.333... seconds, which may not match the original float value exactly.
**How to avoid:** Use onset tolerance of 50ms (standard in mir_eval). For round-trip tests, compare in tick space rather than seconds where possible.
**Warning signs:** Tests fail with differences like 0.499987 vs 0.500000 seconds.

### Pitfall 3: Conflating Test Runner Configurations
**What goes wrong:** Benchmark files (`*.bench.ts`) get picked up by Jest test runs, or test files get picked up by `vitest bench`.
**Why it happens:** The project uses both Jest (6 packages) and Vitest (2 packages). Default glob patterns overlap.
**How to avoid:** Put bench files in explicit `benchmarks/` directories. Ensure jest.config.js `testMatch` excludes `*.bench.ts`. Vitest bench already uses a separate default pattern (`**/*.{bench,benchmark}.?(c|m)[jt]s?(x)`).
**Warning signs:** `jest` command fails with "unexpected token" on bench files.

### Pitfall 4: Notation Screenshots Flaky Across Platforms
**What goes wrong:** Playwright screenshot tests pass locally but fail in CI due to different font rendering or anti-aliasing.
**Why it happens:** macOS and Ubuntu render fonts differently. VexFlow SVG output can vary by browser version.
**How to avoid:** Generate baseline screenshots in CI (not locally). Use `maxDiffPixelRatio: 0.01` (already configured). Run Playwright in Docker for consistency. Use `--update-snapshots` flag to regenerate baselines when intentional changes occur.
**Warning signs:** Screenshot diffs showing identical-looking notation but 0.5% pixel differences.

### Pitfall 5: Not Testing the Actual Export Pipeline
**What goes wrong:** Accuracy tests pass for individual functions but the full pipeline has integration errors.
**Why it happens:** Export pipeline involves multi-step orchestration (composition -> MIDI -> sfizz -> gain -> mix -> reverb -> normalize -> encode) where each step could introduce errors not visible in isolation.
**How to avoid:** Include integration tests that run the full pipeline on representative compositions. Mark as `@slow` or separate test suite since they require ffmpeg/sfizz.
**Warning signs:** All unit tests pass but exported audio sounds wrong.

### Pitfall 6: DAW Compatibility Testing Scope Creep
**What goes wrong:** Spending excessive time trying to test compatibility with every DAW version.
**Why it happens:** DAW MIDI import behavior varies significantly -- Logic uses MIDI channels internally, Ableton combines multi-channel events, Reaper handles program changes differently.
**How to avoid:** Focus on SMF format correctness (valid headers, proper track structure, correct event types) rather than DAW-specific behavior. Test that exported MIDI re-parses correctly through @tonejs/midi (the same library used for import). Document known DAW quirks but don't try to work around all of them.
**Warning signs:** Week spent debugging why Ableton merges tracks that Reaper handles correctly.

## Code Examples

Verified patterns from the existing codebase:

### Programmatic MIDI Fixture (existing pattern)
```typescript
// Source: packages/midi-transcriber/src/__tests__/fixtures/generators.ts
export function generateMultiTrackMidi(): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });
  const violin = midi.addTrack();
  violin.name = 'Violin';
  violin.addNote({ midi: 76, time: 0, duration: 0.5, velocity: 0.75 });
  // ... more notes ...
  return midi.toArray().buffer;
}
```

### Round-Trip Test (existing pattern)
```typescript
// Source: packages/midi-exporter/src/__tests__/roundtrip.test.ts
const midiBuffer = compositionToMidi(composition);
const parsed = parseMidiFile(Buffer.from(midiBuffer));
expect(parsed.notes.length).toBe(2);
const pitches = parsed.notes.map(n => n.midi).sort((a, b) => a - b);
expect(pitches).toContain(60);
expect(pitches).toContain(64);
```

### Performance Timing Assertion (existing pattern)
```typescript
// Source: packages/midi-transcriber/src/__tests__/complex-midi.test.ts
it('completes transcription in under 5 seconds', () => {
  const buffer = generateDenseNotesMidi();
  const startTime = performance.now();
  transcribeMidi(buffer);
  const endTime = performance.now();
  expect(endTime - startTime).toBeLessThan(5000);
});
```

### Playwright Screenshot Regression (existing pattern)
```typescript
// Source: apps/web/e2e/demo-screenshots.spec.ts
test(`renders ${demo.name} correctly`, async ({ page }) => {
  await page.click(`button:has-text("${demo.buttonText}")`);
  await page.waitForSelector('svg', { timeout: 5000 });
  await page.waitForTimeout(500);
  const svgScore = page.locator('svg').first();
  await expect(svgScore).toHaveScreenshot(`${demo.name}.png`, {
    animations: 'disabled',
  });
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual timing with `performance.now()` | `vitest bench` with Tinybench | Vitest 1.0+ (2023) | Statistical rigor, CI comparison, JSON output |
| Jest-only test setup | Mixed Jest + Vitest (this project) | Project evolution | Vitest for web/creative-input, Jest for packages |
| No CI benchmarks | `benchmark-action/github-action-benchmark` | Established 2023+ | PR comments, historical tracking, regression alerts |
| Manual screenshot comparison | Playwright `toHaveScreenshot` | Playwright 1.20+ (2022) | Automated diffing with configurable tolerance |

**Deprecated/outdated:**
- Vitest `benchmark.outputFile`: Deprecated in favor of `benchmark.outputJson`
- Manual `performance.now()` timing loops: Replaced by `vitest bench` which handles warmup, iteration, and statistics

## Open Questions

1. **Vitest bench in Jest-only packages**
   - What we know: 6 of 8 packages use Jest, not Vitest. `vitest bench` requires Vitest.
   - What's unclear: Can we run `vitest bench` in packages that use Jest for unit tests? Do they conflict?
   - Recommendation: Add Vitest as a devDependency only in packages that need benchmarks (midi-transcriber, midi-exporter, audio-renderer). Keep Jest for existing tests. Bench files are separate from test files (different commands, different file patterns). Vitest and Jest coexist fine when using separate configs.

2. **Accuracy score "public publishing" (success criterion #7)**
   - What we know: The criterion says "Public accuracy scores published for transparency."
   - What's unclear: Where to publish? README badge? GitHub Pages dashboard? Static file?
   - Recommendation: Generate a `benchmarks/accuracy-report.json` artifact in CI, and render it as a markdown table in the repo README via a CI step. Simple, maintainable, no external hosting.

3. **Backend benchmark environment (sfizz/ffmpeg)**
   - What we know: Backend export pipeline needs sfizz and ffmpeg for integration benchmarks. CI currently runs on `ubuntu-latest` without these.
   - What's unclear: Can we install sfizz in GitHub Actions? Is Docker required?
   - Recommendation: Performance benchmarks for the backend should focus on what runs without sfizz (MIDI generation, composition processing). Full pipeline benchmarks requiring sfizz/ffmpeg are integration tests that need Docker -- gate these behind an env flag.

4. **Standardizing on one test runner**
   - What we know: Mixed Jest/Vitest is a maintenance burden. Both work.
   - What's unclear: Whether Phase 13 should include test runner migration.
   - Recommendation: Out of scope for Phase 13. Keep both runners. Focus on the 7 success criteria. Runner consolidation can happen in a future technical debt phase.

## Mapping to Success Criteria

| # | Criterion | Approach | New Code Required |
|---|-----------|----------|-------------------|
| 1 | MIDI accuracy benchmark suite | TypeScript accuracy metrics module + fixture-based tests | `accuracy/metrics.ts`, `accuracy/noteMatching.ts`, test files |
| 2 | DAW compatibility tests | MIDI format validation (header, track structure, events) via @tonejs/midi assertions | `dawCompatibility.test.ts` |
| 3 | Musical notation accuracy tests | Playwright screenshot regression on 7 demo compositions | Extend `notation-accuracy.spec.ts` |
| 4 | Performance benchmarks | `vitest bench` with `*.bench.ts` files | Bench files in midi-transcriber, midi-exporter, audio-renderer |
| 5 | Regression test suite | All above + existing 974+ tests | Aggregate scores, fail CI on regression |
| 6 | Automated CI pipeline | Enhanced `.github/workflows/ci.yml` + benchmark workflow | CI config changes |
| 7 | Public accuracy scores | JSON artifact in CI + README rendering | CI step + markdown generation |

## Sources

### Primary (HIGH confidence)
- Codebase analysis: 53 test files across 8 packages, 2 test runners (Jest 29.7.0, Vitest 4.0.18)
- Existing CI: `.github/workflows/ci.yml` -- type-check, lint, test, build pipeline
- Existing Playwright: `apps/web/playwright.config.ts` + `e2e/demo-screenshots.spec.ts`
- Existing MIDI fixtures: `packages/midi-transcriber/src/__tests__/fixtures/generators.ts`
- Existing round-trip tests: `packages/midi-exporter/src/__tests__/roundtrip.test.ts`
- Vitest bench docs: https://vitest.dev/config/benchmark

### Secondary (MEDIUM confidence)
- mir_eval Python library for transcription evaluation methodology: https://github.com/mir-evaluation/mir_eval
- GitHub Action for benchmark tracking: https://github.com/benchmark-action/github-action-benchmark
- MIDI SMF format specification: https://midi.org/standard-midi-files
- Ableton/Logic/Reaper MIDI compatibility: https://www.soundonsound.com/techniques/ableton-midi-files-daw-daw

### Tertiary (LOW confidence)
- CodSpeed for stable CI benchmarks: https://codspeed.io/blog/vitest-bench-performance-regressions (not recommending, but noted as alternative)
- ISMIR 2025 transcription quality assessment: https://ismir2025program.ismir.net/lbd_446.html (academic context only)
- Notation engraving error detection research: https://arxiv.org/abs/2510.02746 (academic context only)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All tools already in project or well-established GitHub Actions
- Architecture: HIGH - Extends existing proven patterns (fixtures, round-trip tests, screenshots)
- MIDI accuracy metrics: MEDIUM - Adapting mir_eval methodology to TypeScript is straightforward but novel to this project
- DAW compatibility: MEDIUM - Programmatic validation is solid; actual DAW testing is out of scope
- CI integration: MEDIUM - vitest bench `--outputJson` + `--compare` is experimental but functional
- Pitfalls: HIGH - Based on direct codebase analysis of existing test infrastructure challenges

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (stable domain, tools not fast-moving)
