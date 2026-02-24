---
phase: 12-backend-multi-instrument-rendering
plan: 01
subsystem: api
tags: [midi, multi-track, gm-program, sfizz, backend-rendering]

# Dependency graph
requires:
  - phase: 06-export-capabilities
    provides: compositionToMidi single-track MIDI export with @tonejs/midi
  - phase: 07.1-multi-track-foundation
    provides: Track type with instrumentId, staves/parts structure
provides:
  - compositionToMultiTrackMidi function for per-track MIDI generation
  - INSTRUMENT_GM_PROGRAM mapping (all 128 GM instruments)
  - extractNotesForTrack helper for single-track note extraction
affects: [12-02, 12-03, 12-04, backend-rendering-pipeline]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Per-track MIDI extraction via extractNotesForTrack"
    - "GM program number mapping for instrument-to-MIDI translation"
    - "Channel 9 reservation for drums with modulo-15 wrapping"

key-files:
  created: []
  modified:
    - packages/midi-exporter/src/MidiExporter.ts
    - packages/midi-exporter/src/index.ts
    - packages/midi-exporter/src/__tests__/MidiExporter.test.ts
    - packages/midi-exporter/src/__tests__/testHelpers.ts

key-decisions:
  - "Shared setupMidiHeader and addExpressionEvents helpers extracted from compositionToMidi for DRY reuse"
  - "Channel assignment: non-drum tracks use 0-8 then 10-15, skipping channel 9; modulo-15 wrap for >15 tracks"
  - "Expression events (pedal, volume, hairpin) applied to first track only in multi-track mode"
  - "INSTRUMENT_GM_PROGRAM exported for cross-reference with Plan 12-02 instrument mapping"

patterns-established:
  - "extractNotesForTrack: per-track note extraction with tie handling"
  - "assignMidiChannel: MIDI channel assignment respecting GM drum convention"
  - "compositionWithMultiTracks test helper for multi-instrument test fixtures"

# Metrics
duration: 33min
completed: 2026-02-24
---

# Phase 12 Plan 01: Multi-Track MIDI Generation Summary

**compositionToMultiTrackMidi with 128-instrument GM program mapping and per-track MIDI channel assignment for backend sfizz rendering**

## Performance

- **Duration:** 33 min
- **Started:** 2026-02-24T14:50:52Z
- **Completed:** 2026-02-24T15:24:22Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- New compositionToMultiTrackMidi function produces one MIDI track per composition track with correct GM program and channel
- All 128 GM instrument IDs mapped to program numbers in INSTRUMENT_GM_PROGRAM
- Refactored extractNotes to use extractNotesForTrack internally (DRY, enables per-track extraction)
- Extracted shared setupMidiHeader and addExpressionEvents helpers to eliminate duplication
- 6 new tests covering multi-track output, drum channel 9, default instrument, note separation, backward compatibility, and channel skip logic

## Task Commits

Each task was committed atomically:

1. **Task 1: Create INSTRUMENT_GM_PROGRAM mapping and compositionToMultiTrackMidi function** - `86f7b8c` (feat)
2. **Task 2: Add tests for compositionToMultiTrackMidi** - `b942b14` (test)

## Files Created/Modified
- `packages/midi-exporter/src/MidiExporter.ts` - Added INSTRUMENT_GM_PROGRAM, getGMProgram, assignMidiChannel, extractNotesForTrack, setupMidiHeader, addExpressionEvents, compositionToMultiTrackMidi; refactored extractNotes and compositionToMidi
- `packages/midi-exporter/src/index.ts` - Added exports for compositionToMultiTrackMidi and INSTRUMENT_GM_PROGRAM
- `packages/midi-exporter/src/__tests__/MidiExporter.test.ts` - Added 6 test cases for multi-track MIDI export
- `packages/midi-exporter/src/__tests__/testHelpers.ts` - Added createTrack and compositionWithMultiTracks helpers

## Decisions Made
- Extracted setupMidiHeader and addExpressionEvents as shared helpers (was inline in compositionToMidi) to avoid code duplication between single-track and multi-track export
- Channel assignment uses slot-based mapping (0-8 then 10-15 skipping 9) with modulo-15 wrap for compositions with >15 non-drum tracks
- Expression events applied only to first note track in multi-track mode (matches existing single-track behavior)
- INSTRUMENT_GM_PROGRAM exported as named export for Plan 12-02 to cross-reference

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- compositionToMultiTrackMidi is ready for backend rendering pipeline (Plan 12-02)
- INSTRUMENT_GM_PROGRAM mapping available for cross-reference with SFZ instrument mapping
- All 38 midi-exporter tests pass (32 existing + 6 new)

## Self-Check: PASSED

- All 4 modified/created source files verified on disk
- Both task commits (86f7b8c, b942b14) verified in git log
- compositionToMultiTrackMidi export verified in index.ts
- INSTRUMENT_GM_PROGRAM export verified in index.ts
- Type-check passes, all 38 tests pass

---
*Phase: 12-backend-multi-instrument-rendering*
*Completed: 2026-02-24*
