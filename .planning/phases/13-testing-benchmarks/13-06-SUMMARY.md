---
phase: 13-testing-benchmarks
plan: 06
subsystem: testing
tags: [midi, benchmarks, tonejs-midi, stress-test, fixtures]

# Dependency graph
requires:
  - phase: 03.2-transcription-pipeline
    provides: "@tonejs/midi MIDI generation patterns"
provides:
  - 17 programmatic MIDI benchmark generators across 6 categories
  - generateAll.ts script for deterministic MIDI file regeneration
  - GeneratorEntry interface for consistent generator output
  - ALL_GENERATORS collection for batch processing
affects: [13-testing-benchmarks, audio-verification, rendering-pipeline]

# Tech tracking
tech-stack:
  added: ["@tonejs/midi (benchmarks workspace)"]
  patterns: ["GeneratorEntry { name, description, midi } return type for generators", "tick-based note placement for tempo-varying MIDI", "CC64 normalized 0-1 values for @tonejs/midi pedal"]

key-files:
  created:
    - benchmarks/midi/generators/dynamics.ts
    - benchmarks/midi/generators/pedal.ts
    - benchmarks/midi/generators/polyphony.ts
    - benchmarks/midi/generators/tempo.ts
    - benchmarks/midi/generators/articulation.ts
    - benchmarks/midi/generators/edgeCases.ts
    - benchmarks/midi/generators/index.ts
    - benchmarks/midi/generateAll.ts
    - benchmarks/midi/README.md
    - benchmarks/package.json
    - benchmarks/tsconfig.json
  modified:
    - pnpm-workspace.yaml
    - package.json
    - .gitignore

key-decisions:
  - "17 generators (exceeds 15 minimum): dynamics(3) + pedal(3) + polyphony(3) + tempo(3) + articulation(2) + edgeCases(3)"
  - "Removed type:module from benchmarks/package.json for @tonejs/midi CJS compatibility"
  - "Tick-based note placement (addNote with ticks/durationTicks) for tempo generators to avoid time-to-tick conversion issues"

patterns-established:
  - "GeneratorEntry interface: { name, description, midi } return type for all benchmark generators"
  - "ALL_GENERATORS array pattern: collect generator results in index.ts for batch processing"
  - "Validation round-trip: write MIDI then re-parse to verify valid SMF format"

# Metrics
duration: 4min
completed: 2026-03-01
---

# Phase 13 Plan 06: Benchmark MIDI Suite Summary

**17 programmatic MIDI generators across 6 categories (dynamics, pedal, polyphony, tempo, articulation, edge cases) with deterministic regeneration via generateAll.ts**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-01T03:18:14Z
- **Completed:** 2026-03-01T03:22:45Z
- **Tasks:** 2
- **Files modified:** 14

## Accomplishments
- 17 benchmark MIDI generators covering dynamics (3), pedal (3), polyphony (3), tempo (3), articulation (2), and edge cases (3)
- Each generator documents what specific rendering/transcription failure it exposes
- All 17 MIDI files validate as correct SMF format via round-trip parsing
- Deterministic regeneration via `pnpm generate-benchmarks` command

## Task Commits

Each task was committed atomically:

1. **Task 1: Set up benchmarks workspace and create MIDI generator modules** - `25a8d1e` (feat)
2. **Task 2: Create generateAll script, README, and write MIDI files to disk** - `20f43ce` (feat)

## Files Created/Modified
- `benchmarks/package.json` - Workspace package with @tonejs/midi dependency
- `benchmarks/tsconfig.json` - TypeScript config for benchmarks package
- `pnpm-workspace.yaml` - Added benchmarks to workspace packages
- `benchmarks/midi/generators/dynamics.ts` - 3 generators: dynamics range, crescendo/decrescendo, subito dynamics
- `benchmarks/midi/generators/pedal.ts` - 3 generators: long pedal span, pedal across chords, half pedal
- `benchmarks/midi/generators/polyphony.ts` - 3 generators: dense polyphony, thick chords, rapid arpeggios
- `benchmarks/midi/generators/tempo.ts` - 3 generators: accelerando, ritardando, abrupt tempo shifts
- `benchmarks/midi/generators/articulation.ts` - 2 generators: trills/tremolos, rapid repeated notes
- `benchmarks/midi/generators/edgeCases.ts` - 3 generators: silence gaps, extreme registers, max velocity
- `benchmarks/midi/generators/index.ts` - GeneratorEntry interface, ALL_GENERATORS collection, re-exports
- `benchmarks/midi/generateAll.ts` - Script to generate all MIDI files with round-trip validation
- `benchmarks/midi/README.md` - Documentation with file catalog and usage instructions
- `package.json` - Added generate-benchmarks script
- `.gitignore` - Added benchmarks/midi/output/ exclusion

## Decisions Made
- Used 17 generators (exceeding 15 minimum) to provide comprehensive category coverage
- Removed `"type": "module"` from benchmarks/package.json because @tonejs/midi uses CJS exports; tsx handles ESM syntax transpilation without the explicit module type
- Used tick-based note placement (`ticks`/`durationTicks`) for tempo generators to avoid time-to-tick conversion ambiguity when BPM changes per beat

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed type:module from benchmarks/package.json**
- **Found during:** Task 2 (running generateAll.ts)
- **Issue:** `"type": "module"` in package.json caused `@tonejs/midi` named import to fail (CJS module, no named ESM export)
- **Fix:** Removed `"type": "module"` — tsx handles ESM TypeScript syntax without it
- **Files modified:** benchmarks/package.json
- **Verification:** All 17 generators compile and generate valid MIDI files
- **Committed in:** 20f43ce (Task 2 commit)

**2. [Rule 3 - Blocking] Replaced __dirname with import.meta.url for ESM compatibility**
- **Found during:** Task 2 (generating MIDI files)
- **Issue:** Plan used `__dirname` which is unavailable in ESM context; tsx requires `import.meta.url` approach
- **Fix:** Used `fileURLToPath(import.meta.url)` and `dirname()` for __dirname equivalent
- **Files modified:** benchmarks/midi/generateAll.ts
- **Verification:** generateAll.ts runs successfully, writes files to correct output directory
- **Committed in:** 20f43ce (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both fixes necessary for @tonejs/midi CJS compatibility. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviations.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 17 benchmark MIDI files ready for audio verification tool (Phase 13 subsequent plans)
- Generators can be extended by adding functions to existing category modules or creating new ones
- `ALL_GENERATORS` array in index.ts auto-collects all generators for batch processing

## Self-Check: PASSED

All 12 created files verified present. Both task commits (25a8d1e, 20f43ce) verified in git log.

---
*Phase: 13-testing-benchmarks*
*Completed: 2026-03-01*
