---
phase: 13-testing-benchmarks
plan: 05
subsystem: testing
tags: [ci, github-actions, benchmarks, accuracy, readme, vitest]

# Dependency graph
requires:
  - phase: 13-03
    provides: "Vitest bench files in midi-transcriber, midi-exporter, music-engine"
  - phase: 13-04
    provides: "run-accuracy.ts and accuracy-report.ts for accuracy score aggregation"
provides:
  - "Enhanced CI workflow with accuracy report generation and artifact upload"
  - "Dedicated benchmarks workflow with vitest bench for 3 packages"
  - "README accuracy badge updater script for automated score publishing"
  - "Seeded README.md with project overview and accuracy score markers"
affects: [14-web-usability, deployment]

# Tech tracking
tech-stack:
  added: [github-actions, actions/upload-artifact@v4, playwright-in-ci]
  patterns: [continue-on-error for non-blocking CI steps, concurrency groups for benchmarks, marker-based README updates]

key-files:
  created:
    - .github/workflows/benchmarks.yml
    - benchmarks/update-readme-badge.ts
    - README.md
  modified:
    - .github/workflows/ci.yml
    - package.json

key-decisions:
  - "continue-on-error for accuracy and benchmark steps so CI does not block on report failures"
  - "Concurrency group for benchmarks workflow to prevent overlapping runs"
  - "Marker-based README replacement for idempotent score updates"
  - "Placeholder README seeded with project overview and accuracy markers"

patterns-established:
  - "CI artifact upload: accuracy reports and benchmark results stored as 90-day artifacts"
  - "Marker-based README sections: ACCURACY-SCORES-START/END for automated updates"
  - "Benchmark JSON output: --outputJson flag for machine-readable vitest bench results"

# Metrics
duration: 3min
completed: 2026-03-01
---

# Phase 13 Plan 05: CI Pipeline Enhancement + README Accuracy Scores Summary

**Enhanced CI with Playwright accuracy tests, dedicated benchmarks workflow for 3 packages, and README badge updater for public score transparency**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-01T10:10:45Z
- **Completed:** 2026-03-01T10:14:00Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- Enhanced CI workflow with Playwright notation accuracy tests, accuracy report generation, and artifact upload
- Created dedicated benchmarks workflow with vitest bench for midi-transcriber, midi-exporter, and music-engine
- Built README accuracy badge updater that reads accuracy.json and produces formatted markdown table
- Seeded README.md with project overview, architecture docs, and accuracy score markers

## Task Commits

Each task was committed atomically:

1. **Task 1: Enhance CI workflow with accuracy tests and benchmark reporting** - `c0172ab` (feat)
2. **Task 2: Create README accuracy badge updater and seed markers** - `fe04530` (feat)

**Plan metadata:** pending (docs: complete plan)

## Files Created/Modified
- `.github/workflows/ci.yml` - Added Playwright install, notation accuracy tests, accuracy report generation, artifact upload
- `.github/workflows/benchmarks.yml` - Dedicated benchmark workflow with vitest bench for 3 packages, concurrency control, manual trigger
- `benchmarks/update-readme-badge.ts` - Reads accuracy.json, builds markdown table, replaces between markers in README
- `README.md` - Project overview with features, architecture, testing commands, and accuracy score markers
- `package.json` - Added `update-readme-scores` script

## Decisions Made
- Used `continue-on-error: true` for accuracy and benchmark steps so CI does not fail on report generation issues
- Benchmarks workflow uses concurrency group to prevent overlapping runs for consistent results
- Each package bench runs independently so one failure does not block others
- Marker-based replacement pattern for idempotent README score updates
- Did not add `benchmark-action/github-action-benchmark` yet -- keeping initial setup simple

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phase 13 (Testing & Benchmarks) is now complete with all 7 plans done
- CI pipeline runs accuracy tests and generates artifacts on every push/PR
- Benchmarks workflow ready for performance tracking on main branch
- README displays accuracy scores section ready for automated updates
- Ready for Phase 14 (Web Usability) or next milestone phase

## Self-Check: PASSED

All files verified present. All commits verified in git log.

---
*Phase: 13-testing-benchmarks*
*Completed: 2026-03-01*
