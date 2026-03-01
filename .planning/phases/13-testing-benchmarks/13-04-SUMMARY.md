---
phase: 13-testing-benchmarks
plan: 04
subsystem: testing
tags: [playwright, screenshot-regression, notation-accuracy, accuracy-report, benchmarks, regression-detection]

# Dependency graph
requires:
  - phase: 13-01
    provides: "MIDI accuracy metrics with precision/recall/F-measure"
  - phase: 13-02
    provides: "DAW compatibility tests for MIDI export"
provides:
  - "Playwright notation accuracy screenshot tests for all 7 demo compositions"
  - "Key signature and multi-track clef rendering visual regression tests"
  - "AccuracyReport/AccuracyScore types for structured test result aggregation"
  - "run-accuracy.ts script aggregating scores from all test suites into JSON/markdown"
  - "Regression detection alerting when scores drop 5% below baseline"
affects: [regression-suite, ci-pipeline, notation-rendering]

# Tech tracking
tech-stack:
  added: [tsx]
  patterns: [screenshot regression, accuracy score aggregation, baseline regression detection]

key-files:
  created:
    - apps/web/e2e/notation-accuracy.spec.ts
    - benchmarks/accuracy-report.ts
    - benchmarks/run-accuracy.ts
    - benchmarks/results/.gitkeep
  modified:
    - .gitignore
    - package.json
    - pnpm-lock.yaml

key-decisions:
  - "Used actual app demo names (Feature Test, Happy Birthday, etc.) instead of plan's placeholder names"
  - "notation- prefix on snapshot names to maintain separate baselines from demo-screenshots.spec.ts"
  - "5% degradation threshold for regression detection (score < baseline * 0.95)"
  - "ESM import.meta.url for __dirname in run-accuracy.ts for tsx compatibility"
  - "tsx added as explicit root devDependency for script execution reliability"

patterns-established:
  - "Accuracy report pattern: run tests, parse output, aggregate into AccuracyScore entries, write JSON + markdown"
  - "Baseline comparison pattern: load baseline.json if present, compare current scores for regression detection"
  - "Screenshot regression pattern: notation- prefixed snapshots with 0.01 maxDiffPixelRatio"

# Metrics
duration: 3min
completed: 2026-03-01
---

# Phase 13 Plan 04: Notation Accuracy & Report Aggregator Summary

**Playwright screenshot regression tests for notation rendering accuracy across 7 demos, plus accuracy report aggregator combining scores from all test suites into trackable JSON with regression detection**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-01T10:03:46Z
- **Completed:** 2026-03-01T10:07:00Z
- **Tasks:** 2
- **Files created:** 4
- **Files modified:** 3

## Accomplishments
- Playwright notation accuracy test spec with 9 tests: 7 demo compositions + key signature + multi-track clefs
- Accuracy report module with AccuracyScore/AccuracyReport types, addScore, and markdown formatting
- run-accuracy.ts runner aggregating midi-transcriber, midi-exporter, music-engine, and Playwright test results
- Regression detection flagging any score that drops 5% below its baseline
- Root `accuracy` script in package.json for one-command report generation
- tsx added as root devDependency for TypeScript script execution

## Task Commits

Each task was committed atomically:

1. **Task 1: Create Playwright notation accuracy screenshot tests** - `8f4ee38` (feat)
2. **Task 2: Create accuracy report aggregator and regression runner** - `3c77078` (feat)

## Files Created/Modified
- `apps/web/e2e/notation-accuracy.spec.ts` - 9 Playwright screenshot regression tests for notation rendering accuracy
- `benchmarks/accuracy-report.ts` - AccuracyScore/AccuracyReport types with addScore, createEmptyReport, formatReportMarkdown
- `benchmarks/run-accuracy.ts` - Script running all accuracy tests and generating JSON + markdown reports
- `benchmarks/results/.gitkeep` - Tracks results directory in git (generated files gitignored)
- `.gitignore` - Added benchmarks/results/*.json and benchmarks/results/*.md
- `package.json` - Added accuracy script and tsx devDependency
- `pnpm-lock.yaml` - Updated for tsx dependency

## Decisions Made
- Used actual app demo names (Feature Test, Happy Birthday, Interstellar, Hero Academia, Lilium, Loneliness, Vogel im Kafig) matching demo-screenshots.spec.ts instead of the plan's placeholder names (Ode to Joy, Twinkle Star, etc.)
- Snapshot names prefixed with `notation-` to maintain independent baselines from demo-screenshots.spec.ts
- 5% degradation threshold (score < baseline * 0.95) chosen as regression detection sensitivity
- Used ESM import.meta.url pattern for __dirname resolution in run-accuracy.ts for tsx compatibility
- Added tsx as explicit root devDependency rather than relying on transitive availability

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Adapted demo list to match actual app**
- **Found during:** Task 1
- **Issue:** Plan specified 7 demos (Ode to Joy, Twinkle Star, Canon in D, etc.) that do not match the actual app buttons
- **Fix:** Used the real demo names from existing demo-screenshots.spec.ts (Feature Test, Happy Birthday, Interstellar, etc.)
- **Files modified:** apps/web/e2e/notation-accuracy.spec.ts
- **Commit:** 8f4ee38

**2. [Rule 3 - Blocking] ESM compatibility for run-accuracy.ts**
- **Found during:** Task 2
- **Issue:** Plan used `__dirname` which is not available in ESM; benchmarks tsconfig uses ESNext modules
- **Fix:** Used `import.meta.url` with `fileURLToPath`/`dirname` for ESM-compatible path resolution
- **Files modified:** benchmarks/run-accuracy.ts
- **Commit:** 3c77078

## Issues Encountered

- **Playwright browser launch blocked in sandbox:** Chromium requires Mach port rendezvous permissions not available in the development sandbox. Screenshot baselines must be generated by the user on first run with `npx playwright test apps/web/e2e/notation-accuracy.spec.ts --update-snapshots`. Test file is syntactically verified (all 9 tests listed successfully) and TypeScript compiles clean.

## User Setup Required

Run once to generate initial screenshot baselines:
```bash
npx playwright test apps/web/e2e/notation-accuracy.spec.ts --update-snapshots
```

Then verify baselines match by re-running:
```bash
npx playwright test apps/web/e2e/notation-accuracy.spec.ts
```

## Next Phase Readiness
- Accuracy report aggregator ready for CI pipeline integration (Plan 13-05)
- Screenshot baselines will be generated on first user run
- Regression detection works with baseline.json (copy accuracy.json to baseline.json to set baseline)

## Self-Check: PASSED

- All 4 created files verified present on disk
- Both task commits verified in git log (8f4ee38, 3c77078)
- TypeScript compilation passes for benchmarks directory
- 9 Playwright tests listed successfully

---
*Phase: 13-testing-benchmarks*
*Completed: 2026-03-01*
