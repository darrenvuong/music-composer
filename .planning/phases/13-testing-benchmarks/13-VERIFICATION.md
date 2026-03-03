---
phase: 13-testing-benchmarks
verified: 2026-03-01T23:10:00Z
status: gaps_found
score: 8/9 must-haves verified
gaps:
  - truth: "Notation accuracy screenshot baselines exist and tests can pass"
    status: partial
    reason: "Playwright test file is substantive and correct but snapshot baseline directory does not exist. Tests cannot pass without baselines."
    artifacts:
      - path: "apps/web/e2e/notation-accuracy.spec.ts"
        issue: "apps/web/e2e/notation-accuracy.spec.ts-snapshots/ directory does not exist"
    missing:
      - "Run: npx playwright test apps/web/e2e/notation-accuracy.spec.ts --update-snapshots with dev server running"
human_verification:
  - test: "Generate Playwright notation accuracy baselines"
    expected: "9 PNG baseline screenshots created in apps/web/e2e/notation-accuracy.spec.ts-snapshots/"
    why_human: "Requires running browser and dev server; cannot execute in sandbox"
---

# Phase 13: Testing and Benchmarks Verification Report

**Phase Goal:** Establish quality benchmarks and comprehensive testing for accuracy verification
**Verified:** 2026-03-01T23:10:00Z
**Status:** gaps_found (1 gap -- missing Playwright snapshot baselines)
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | MIDI accuracy benchmark suite measures transcription fidelity with precision/recall/F-measure | VERIFIED | accuracy/metrics.ts; evaluateNoteAccuracy; 187 tests pass |
| 2 | DAW compatibility tests verify MIDI format correctness and round-trip fidelity | VERIFIED | dawCompatibility.test.ts (15) plus roundtripFidelity.test.ts (7); 60 total pass |
| 3 | Musical notation accuracy tests validate rendering visually | PARTIAL | notation-accuracy.spec.ts exists (9 tests) but snapshots directory missing |
| 4 | Performance benchmarks cover transcription throughput, export speed, utility hot-paths | VERIFIED | vitest bench: 5 transcription plus 4 export plus 9 pitch/duration benchmarks |
| 5 | Regression test suite prevents quality degradation | VERIFIED | run-accuracy.ts; 5pct threshold; addScore regression detection |
| 6 | Automated CI pipeline runs all benchmarks on each release | VERIFIED | ci.yml accuracy steps; benchmarks.yml vitest bench for 3 packages |
| 7 | Public accuracy scores published for transparency | VERIFIED | README markers; update-readme-badge.ts; pnpm update-readme-scores |
| 8 | Benchmark MIDI suite stress-tests dynamics/pedal/polyphony/tempo | VERIFIED | 17 MIDI files from 17 generators across 6 categories |
| 9 | Audio metrics pipeline computes objective quality metrics from rendered audio | VERIFIED | audioMetrics.ts (434 lines); 9 metric categories; 13 tests pass |

**Score: 8/9 truths verified** (1 partial -- notation screenshot baselines missing)

---

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| packages/midi-transcriber/src/accuracy/metrics.ts | VERIFIED | 103 lines; evaluateNoteAccuracy, AccuracyResult |
| packages/midi-transcriber/src/accuracy/noteMatching.ts | VERIFIED | 147 lines; matchNotes, NoteEvent, MatchedPair per mir_eval |
| packages/midi-transcriber/src/accuracy/index.ts | VERIFIED | Barrel exports all accuracy types and functions |
| packages/midi-transcriber/src/__tests__/accuracy/noteAccuracy.test.ts | VERIFIED | F=1.0 scores on all note accuracy tests |
| packages/midi-transcriber/src/__tests__/accuracy/keyDetection.test.ts | VERIFIED | 92.3% accuracy (12/13 keys) |
| packages/midi-transcriber/src/__tests__/accuracy/rhythmAccuracy.test.ts | VERIFIED | 100% duration quantization accuracy |
| packages/midi-exporter/src/__tests__/accuracy/dawCompatibility.test.ts | VERIFIED | 15 SMF format validation tests pass |
| packages/midi-exporter/src/__tests__/accuracy/roundtripFidelity.test.ts | VERIFIED | 7 fidelity tests; pitchAccuracy=1.0 for simple melodies |
| packages/midi-transcriber/src/__tests__/benchmarks/transcription.bench.ts | VERIFIED | 5 vitest bench benchmarks |
| packages/midi-exporter/src/__tests__/benchmarks/export.bench.ts | VERIFIED | 4 vitest bench benchmarks |
| packages/music-engine/src/__tests__/benchmarks/pitchUtils.bench.ts | VERIFIED | 9 vitest bench benchmarks |
| packages/midi-transcriber/vitest.config.ts | VERIFIED | Exists; bench script in package.json |
| packages/midi-exporter/vitest.config.ts | VERIFIED | Exists; bench script in package.json |
| packages/music-engine/vitest.config.ts | VERIFIED | Exists; bench script in package.json |
| apps/web/e2e/notation-accuracy.spec.ts | PARTIAL | 75 lines, 9 tests; snapshots directory does not exist |
| benchmarks/accuracy-report.ts | VERIFIED | 75 lines; AccuracyScore/AccuracyReport types, addScore |
| benchmarks/run-accuracy.ts | VERIFIED | 230 lines; pnpm accuracy script |
| benchmarks/update-readme-badge.ts | VERIFIED | Updates README between ACCURACY-SCORES markers |
| .github/workflows/ci.yml | VERIFIED | Playwright install, accuracy test run, artifact upload |
| .github/workflows/benchmarks.yml | VERIFIED | vitest bench 3 packages; concurrency control; manual trigger |
| benchmarks/midi/generators/dynamics.ts | VERIFIED | 3 generators (dynamics range, crescendo, subito) |
| benchmarks/midi/generators/pedal.ts | VERIFIED | 3 generators (long span, across chords, half pedal) |
| benchmarks/midi/generators/polyphony.ts | VERIFIED | 3 generators (dense, thick chords, rapid arpeggios) |
| benchmarks/midi/generators/tempo.ts | VERIFIED | 3 generators (accelerando, ritardando, abrupt shifts) |
| benchmarks/midi/generators/articulation.ts | VERIFIED | 2 generators (trills/tremolos, rapid repeated) |
| benchmarks/midi/generators/edgeCases.ts | VERIFIED | 3 generators (silence, extreme registers, max velocity) |
| benchmarks/midi/generators/index.ts | VERIFIED | ALL_GENERATORS (17 entries), GeneratorEntry interface |
| benchmarks/midi/generateAll.ts | VERIFIED | Generates 17 files with round-trip SMF validation |
| benchmarks/midi/output/ (17 .mid files) | VERIFIED | 17 files confirmed present |
| packages/audio-renderer/src/wavParser.ts | VERIFIED | 162 lines; 16-bit, 24-bit, 32-bit IEEE float |
| packages/audio-renderer/src/fft.ts | VERIFIED | 139 lines; iterative Cooley-Tukey FFT |
| packages/audio-renderer/src/audioMetrics.ts | VERIFIED | 434 lines; analyzeAudio returning AudioMetrics |
| packages/audio-renderer/src/__tests__/fft.test.ts | VERIFIED | 11 tests pass |
| packages/audio-renderer/src/__tests__/audioMetrics.test.ts | VERIFIED | 13 tests pass |

---

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| accuracy/metrics.ts | accuracy/noteMatching.ts | import matchNotes (line 8) | WIRED |
| noteAccuracy.test.ts | accuracy/metrics.ts | import evaluateNoteAccuracy | WIRED |
| audioMetrics.ts | wavParser.ts | import parseWav (line 11) | WIRED |
| audioMetrics.ts | fft.ts | import fft/magnitudeSpectrum (line 12) | WIRED |
| generateAll.ts | generators/index.ts | import ALL_GENERATORS | WIRED |
| dawCompatibility.test.ts | MidiExporter.ts | import compositionToMidi | WIRED |
| run-accuracy.ts | test packages | pnpm --filter X test via execSync | WIRED |
| ci.yml | run-accuracy.ts | npx tsx benchmarks/run-accuracy.ts step | WIRED |
| benchmarks.yml | vitest bench | pnpm --filter X bench steps (3 packages) | WIRED |
| audio-renderer/index.ts | audioMetrics/fft/wavParser | barrel exports lines 70-90 | WIRED |

---

### Anti-Patterns Found

| File | Issue | Severity | Impact |
|------|-------|----------|--------|
| apps/web/e2e/notation-accuracy.spec.ts | Snapshot baselines do not exist | WARNING | Tests fail until --update-snapshots is run |
| README.md | Placeholder accuracy scores only | INFO | By design; populated when pnpm accuracy runs |
| benchmarks/results/ | Empty directory | INFO | By design; generated on demand and gitignored |

No blocker-level stubs found. All logic files are substantive implementations (100-434 lines each).

---

### Human Verification Required

#### 1. Generate Playwright Notation Accuracy Baselines

**Test:** Start the dev server with pnpm dev, then run:

    npx playwright test apps/web/e2e/notation-accuracy.spec.ts --update-snapshots

**Expected:** 9 PNG baseline screenshots created in apps/web/e2e/notation-accuracy.spec.ts-snapshots/.
Running again without --update-snapshots should pass all 9 tests.

**Why human:** Playwright requires a running Chromium browser and dev server.
Chromium launch is blocked in the autonomous sandbox.
Documented in 13-04-SUMMARY.md under Issues Encountered.

---

### Gaps Summary

One gap prevents full goal achievement: notation accuracy screenshot baselines have not been generated.

The Playwright test file apps/web/e2e/notation-accuracy.spec.ts is fully implemented with 9 tests
covering all 7 demo compositions (Feature Test, Happy Birthday, Interstellar, Hero Academia, Lilium,
Loneliness, Vogel im Kafig) plus key signature and multi-track clef rendering.
The implementation uses actual app button text adapted from demo-screenshots.spec.ts.
The CI workflow is wired to install Playwright browsers and run these tests.

The apps/web/e2e/notation-accuracy.spec.ts-snapshots/ directory does not exist.
Playwright screenshot regression tests require pre-existing baseline images.
Without baselines, the test command always fails.
The fix is one user command with the dev server running:

    npx playwright test apps/web/e2e/notation-accuracy.spec.ts --update-snapshots

This gap is a known sandbox limitation documented in 13-04-SUMMARY.md, not a code defect.

All other 8 criteria are fully met:
- MIDI accuracy: evaluateNoteAccuracy with F=1.0 scores; 187 passing tests
- DAW compatibility: 22 tests validating SMF format and round-trip fidelity; 60 passing
- Performance benchmarks: 18 vitest bench benchmarks across 3 packages (4K-24M ops/sec)
- Regression suite: score aggregation with 5% degradation threshold and baseline comparison
- CI pipeline: two workflows targeting accuracy tests and benchmark runs
- Public scores: README markers ready; update-readme-badge.ts registered as pnpm script
- Benchmark MIDI suite: 17 deterministically generated stress-test files in 6 categories
- Audio metrics pipeline: 9 objective metrics from raw WAV buffers; 461 passing tests

---

_Verified: 2026-03-01T23:10:00Z_
_Verifier: Claude (gsd-verifier)_
