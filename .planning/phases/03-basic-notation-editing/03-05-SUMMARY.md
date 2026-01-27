---
phase: 03-basic-notation-editing
plan: 05
subsystem: ui
tags: [react, hooks, cursor, animation, react-native-reanimated, fraction.js]

# Dependency graph
requires:
  - phase: 02-music-data-model-state
    provides: Duration type, Fraction.js arithmetic patterns
  - phase: 03-03
    provides: MeasureLayout type for positioning
provides:
  - useCursor hook for cursor state management
  - getCursorXFraction helper for beat-to-position conversion
  - Cursor component with animated position updates
affects: [03-06, 03-07, 03-08, 03-09, note-entry, playback]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Cursor state machine with measureIndex + beatPosition
    - Duration-based cursor advancement with measure wrapping
    - Spring/timing animation combination for cursor movement

key-files:
  created:
    - packages/music-renderer/src/hooks/useCursor.ts
    - packages/music-renderer/src/components/Cursor.tsx
  modified:
    - packages/music-renderer/src/components/index.ts

key-decisions:
  - "Beat position as Duration fraction for precision"
  - "Spring animation (damping 20, stiffness 300) for natural cursor feel"
  - "Y position uses timing animation (100ms) vs spring for X"

patterns-established:
  - "Cursor X fraction = beatPosition / measureDuration"
  - "Content offset accounts for clef/signatures (70px first on line, 10px otherwise)"

# Metrics
duration: 3min
completed: 2026-01-27
---

# Phase 3 Plan 5: Cursor System Summary

**useCursor hook with state machine for tracking insertion point, plus animated Cursor component using react-native-reanimated spring/timing animations**

## Performance

- **Duration:** 3 min
- **Started:** 2026-01-27T12:32:25Z
- **Completed:** 2026-01-27T12:36:14Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- useCursor hook tracks measureIndex and beatPosition as Duration fraction
- advanceCursor auto-wraps to next measure when exceeding measure duration
- Cursor component animates smoothly with spring X and timing Y transitions
- getCursorXFraction helper converts beat position to 0-1 fraction

## Task Commits

Each task was committed atomically:

1. **Task 1: Create useCursor hook** - `0ecdaeb` (feat)
2. **Task 2: Create Cursor visual component** - `0787763` (feat)

## Files Created/Modified
- `packages/music-renderer/src/hooks/useCursor.ts` - Cursor state machine hook with advanceCursor, jumpToMeasure, getCursorXFraction
- `packages/music-renderer/src/components/Cursor.tsx` - Animated vertical line component using react-native-reanimated
- `packages/music-renderer/src/components/index.ts` - Added Cursor export

## Decisions Made
- Beat position stored as Duration fraction for sub-beat precision (tuplets, dotted notes)
- Spring animation for X (damping: 20, stiffness: 300) gives natural cursor movement
- Timing animation for Y (100ms) provides quick but smooth vertical transitions
- Content offset 70px for first measure on line (clef+signatures), 10px otherwise

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Cursor system ready for integration with note entry (03-06, 03-07)
- useCursor can be connected to composition store for measure count
- onNeedNewMeasure callback enables auto-creating measures when cursor advances past end

---
*Phase: 03-basic-notation-editing*
*Completed: 2026-01-27*
