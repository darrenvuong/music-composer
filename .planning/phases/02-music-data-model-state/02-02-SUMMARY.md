---
phase: 02-music-data-model-state
plan: 02
subsystem: music-engine
tags: [fraction.js, duration-arithmetic, validation, factory-pattern, pure-functions]

# Dependency graph
requires:
  - phase: 02-01
    provides: Music type definitions (Duration, Note, Rest, Chord, Tuplet, Measure, etc.)
provides:
  - Duration arithmetic functions (add, subtract, compare) using Fraction.js
  - Measure validation with correct tuplet ratio handling
  - Factory functions for all music element types
affects: [02-03, 02-04, score-rendering, playback-engine]

# Tech tracking
tech-stack:
  added: [fraction.js]
  patterns: [pure-functions, fraction-based-duration-math, discriminated-union-handling]

key-files:
  created:
    - packages/music-engine/src/duration.ts
    - packages/music-engine/src/validation.ts
    - packages/music-engine/src/factories.ts
  modified:
    - packages/music-engine/src/index.ts
    - packages/music-engine/package.json

key-decisions:
  - "Fraction.js v5+ returns bigint - converted to number for JSON serialization"
  - "Tuplet effective duration = written * (normal/actual) for correct ratio handling"
  - "Factory ID generation uses timestamp + counter (simple, unique enough for now)"

patterns-established:
  - "Pure functions: all duration/validation functions return new objects, never mutate"
  - "Fraction conversion: durationToFraction/fractionToDuration for Fraction.js interop"
  - "Factory defaults: createComposition defaults to 4/4, C major, 120 BPM, schemaVersion 1"

# Metrics
duration: 3min
completed: 2026-01-27
---

# Phase 02 Plan 02: Music Engine Logic Summary

**Duration arithmetic with Fraction.js, measure validation with tuplet ratio handling, and factory functions for all music element types**

## Performance

- **Duration:** 3 min
- **Started:** 2026-01-27T10:09:07Z
- **Completed:** 2026-01-27T10:12:32Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments

- Fraction.js-based duration arithmetic (add, subtract, compare, equal, dotted)
- Measure validation that correctly calculates tuplet effective duration using ratio
- Complete factory function set for Note, Rest, Chord, Tuplet, Measure, Voice, Part, Track, Composition
- All functions are pure with no side effects

## Task Commits

Each task was committed atomically:

1. **Task 1: Install Fraction.js and implement duration arithmetic** - `57b104c` (feat)
2. **Task 2: Implement measure validation with tuplet handling** - `0e543cc` (feat)
3. **Task 3: Implement factory functions for creating music elements** - `0f99d28` (feat)

## Files Created/Modified

- `packages/music-engine/src/duration.ts` - Duration arithmetic using Fraction.js (durationToFraction, fractionToDuration, addDurations, subtractDurations, compareDurations, durationsEqual, dottedDuration, common constants)
- `packages/music-engine/src/validation.ts` - Measure validation (getMeasureDuration with tuplet handling, validateMeasure, validateVoiceMeasures)
- `packages/music-engine/src/factories.ts` - Factory functions (createNote, createRest, createChord, createTuplet, createMeasure, createVoice, createPart, createTrack, createComposition, pitch helper)
- `packages/music-engine/src/index.ts` - Barrel exports for all modules and type re-exports
- `packages/music-engine/package.json` - Added fraction.js dependency

## Decisions Made

1. **Fraction.js bigint conversion** - Fraction.js v5+ returns `bigint` for `n` and `d` properties. Converted to `number` in `fractionToDuration()` since our `Duration` type uses `number` and music durations won't exceed JS number precision.

2. **Tuplet duration formula** - Effective duration = written sum * (normal/actual). A triplet of three eighth notes (written 3/8) has effective duration 2/8 because it plays 3 notes in the time of 2.

3. **Simple ID generation** - Used `${prefix}-${timestamp}-${counter}` pattern. UUID would be better for production but this is sufficient for development and doesn't require additional dependencies.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed Fraction.js bigint type mismatch**
- **Found during:** Task 1 (duration arithmetic implementation)
- **Issue:** Fraction.js v5+ returns `bigint` for `.n` and `.d` properties, but our `Duration` type expects `number`
- **Fix:** Added `Number()` conversion in `fractionToDuration()` function
- **Files modified:** packages/music-engine/src/duration.ts
- **Verification:** `pnpm --filter music-engine type-check` passes
- **Committed in:** 57b104c (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Type error fix necessary for correct operation. No scope creep.

## Issues Encountered

- Parallel plan 02-03 (Zustand state) has lint/type errors in store files - these don't affect this plan's files which all pass type-check and lint individually.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Duration arithmetic ready for measure editing operations
- Validation ready for real-time measure completeness feedback
- Factories ready for creating new compositions and elements
- Ready for Plan 02-03 (Zustand state) and 02-04 (persistence) integration

---
*Phase: 02-music-data-model-state*
*Completed: 2026-01-27*
