---
phase: 10-core-features-expansion
plan: 02
subsystem: audio
tags: [drums, step-sequencer, midi, patterns]

# Dependency graph
requires:
  - phase: 10-01
    provides: Section/Arrangement types and ViewMode for tracks
provides:
  - DrumKit and DrumPattern types for step sequencer data model
  - Preset acoustic and electronic drum kits with GM MIDI mappings
  - Pattern-to-ScheduledNotes converter for playback integration
  - Pattern manipulation utilities (createEmptyPattern, togglePatternStep)
affects: [10-03, 10-04, drum-sequencer-ui, playback-system]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "GM Drum Map MIDI note mappings (35-81 range)"
    - "Record<string, Record<number, number>> for sparse grid data"
    - "midiToPitch for MIDI-to-Pitch type conversion"

key-files:
  created:
    - packages/types/src/music/drum.ts
    - packages/music-engine/src/drums/drumKits.ts
    - packages/music-engine/src/drums/patternToNotes.ts
    - packages/music-engine/src/drums/index.ts
  modified:
    - packages/types/src/music/index.ts
    - packages/music-engine/src/index.ts

key-decisions:
  - "Record<string, Record<number, number>> for grid (simpler than Map for JSON serialization)"
  - "StepsPerBar as 8 | 16 | 32 union type for valid step subdivisions"
  - "GM Drum Map MIDI notes for cross-platform soundfont compatibility"
  - "midiToPitch conversion for proper Pitch type in ScheduledNote"

patterns-established:
  - "DrumSound with id, name, midiNote, shortLabel for UI and playback"
  - "DrumKit category union: acoustic | electronic | world | custom"
  - "drumPatternToScheduledNotes for converting step grid to playable notes"

# Metrics
duration: 4min
completed: 2026-02-06
---

# Phase 10 Plan 02: Drum Kit and Pattern Types Summary

**DrumKit/DrumPattern types with acoustic and electronic preset kits, plus pattern-to-notes converter for step sequencer playback**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-06T17:36:19Z
- **Completed:** 2026-02-06T17:40:03Z
- **Tasks:** 3/3
- **Files modified:** 6

## Accomplishments

- DrumSound/DrumKit/DrumPattern types defining step sequencer data model
- ACOUSTIC_KIT with 9 sounds (kick, snare, hi-hats, toms, crash, ride)
- ELECTRONIC_KIT with 8 sounds (808-style kick, snare, clap, hats, cowbell, rim, tom)
- drumPatternToScheduledNotes for converting grid to playable ScheduledNote array
- createEmptyPattern and togglePatternStep utilities for pattern manipulation

## Task Commits

Each task was committed atomically:

1. **Task 1: Create DrumKit and DrumPattern types** - `2f8dc7f` (feat)
2. **Task 2: Create preset drum kits** - `80501a7` (feat)
3. **Task 3: Create pattern-to-notes converter** - `f19f188` (feat)

## Files Created/Modified

- `packages/types/src/music/drum.ts` - DrumSound, DrumKit, DrumPattern, StepsPerBar types
- `packages/types/src/music/index.ts` - Export drum types
- `packages/music-engine/src/drums/drumKits.ts` - ACOUSTIC_KIT, ELECTRONIC_KIT presets with getDrumKit helper
- `packages/music-engine/src/drums/patternToNotes.ts` - Pattern-to-notes conversion and manipulation utilities
- `packages/music-engine/src/drums/index.ts` - Barrel export for drums module
- `packages/music-engine/src/index.ts` - Export drums module

## Decisions Made

- **Grid as Record<string, Record<number, number>>:** Chose over Map for simpler JSON serialization when saving/loading patterns
- **GM Drum Map MIDI notes:** Used standard General MIDI drum mappings (kick=36, snare=38, etc.) for soundfont compatibility
- **midiToPitch conversion:** Used existing pitchUtils.midiToPitch to convert MIDI note numbers to proper Pitch type, ensuring type safety with ScheduledNote interface

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed Pitch type mismatch in patternToNotes**
- **Found during:** Task 3 (pattern-to-notes converter)
- **Issue:** Plan suggested using MIDI note as string pitch, but ScheduledNote.pitch expects Pitch object type
- **Fix:** Imported midiToPitch from pitchUtils and used it to convert MIDI notes to proper Pitch objects
- **Files modified:** packages/music-engine/src/drums/patternToNotes.ts
- **Verification:** TypeScript compilation passes
- **Committed in:** f19f188 (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Auto-fix necessary for type correctness. No scope creep.

## Issues Encountered

None - plan executed smoothly after type fix.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Drum types and kits ready for UI step sequencer component
- Pattern utilities available for grid interaction and playback
- drumPatternToScheduledNotes integrates with existing smplr-based playback system

---
*Phase: 10-core-features-expansion*
*Completed: 2026-02-06*
