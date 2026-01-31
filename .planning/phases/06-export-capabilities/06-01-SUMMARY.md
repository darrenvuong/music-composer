---
phase: 06-export-capabilities
plan: 01
subsystem: midi
tags: [midi, export, tonejs-midi, composition]

# Dependency graph
requires:
  - phase: 02-music-data-model-state
    provides: Composition, Note, Chord, Duration types
provides:
  - compositionToMidi function for MIDI export
  - compositionToMidiBlob for file downloads
  - Pitch to MIDI number conversion
  - Duration to beats conversion
  - Pedal CC64 control change export
affects: [06-export-capabilities, playback, file-export]

# Tech tracking
tech-stack:
  added: [@tonejs/midi in midi-exporter package]
  patterns: [TDD red-green cycle, MIDI Type 1 format]

key-files:
  created:
    - packages/midi-exporter/package.json
    - packages/midi-exporter/tsconfig.json
    - packages/midi-exporter/jest.config.js
    - packages/midi-exporter/src/index.ts
    - packages/midi-exporter/src/MidiExporter.ts
    - packages/midi-exporter/src/__tests__/MidiExporter.test.ts
  modified: []

key-decisions:
  - "Default velocity 80 when not specified in Composition"
  - "Velocity conversion: 0-127 to 0-1 for @tonejs/midi API"
  - "CC values normalized 0-1 (not 0-127) for @tonejs/midi"
  - "Key signature round-trip has known @tonejs/midi limitation"

patterns-established:
  - "TDD: RED-GREEN commit pattern for features"
  - "MIDI export using @tonejs/midi Midi class"
  - "pitchToMidi: (octave+1)*12 + stepSemitone + alter"

# Metrics
duration: 5min
completed: 2026-01-31
---

# Phase 06 Plan 01: MIDI Exporter Summary

**MIDI exporter package with compositionToMidi using @tonejs/midi, TDD-verified with 18 tests covering notes, chords, ties, pedals, tempo, time/key signatures**

## Performance

- **Duration:** 5 min
- **Started:** 2026-01-31T03:02:04Z
- **Completed:** 2026-01-31T03:07:18Z
- **Tasks:** 2 (TDD: RED + GREEN)
- **Files created:** 6

## Accomplishments

- Created midi-exporter package with @tonejs/midi dependency
- Implemented compositionToMidi converting Composition to MIDI ArrayBuffer
- Handles notes, chords, rests, ties, tuplets with proper timing
- Exports pedal events as CC64 control changes
- Exports tempo, time signature, key signature in MIDI header
- compositionToMidiBlob for browser file downloads
- 18 comprehensive tests including round-trip verification

## Task Commits

TDD tasks committed atomically:

1. **RED: Add failing tests** - `aab466a` (test)
   - Package structure, 18 test cases
2. **GREEN: Implement exporter** - `289ca05` (feat)
   - Full implementation passing all tests

## Files Created

- `packages/midi-exporter/package.json` - Package config with @tonejs/midi
- `packages/midi-exporter/tsconfig.json` - TypeScript configuration
- `packages/midi-exporter/jest.config.js` - Jest test configuration
- `packages/midi-exporter/src/index.ts` - Package exports
- `packages/midi-exporter/src/MidiExporter.ts` - Core export logic
- `packages/midi-exporter/src/__tests__/MidiExporter.test.ts` - 490 lines of tests

## Decisions Made

1. **Default velocity 80** - Reasonable mezzo-forte default when not specified
2. **Velocity 0-127 to 0-1 conversion** - @tonejs/midi uses normalized range
3. **CC values normalized** - Control changes also use 0-1 range
4. **Key signature limitations** - @tonejs/midi has round-trip issues with key parsing

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

1. **@tonejs/midi ppq is read-only** - Cannot set PPQ directly, uses default 480
2. **Key signature round-trip** - @tonejs/midi doesn't parse key names correctly after round-trip (known library issue, documented in STATE.md decisions)
3. **Tempo floating-point** - MIDI stores tempo as microseconds, small precision loss in round-trip

All issues resolved inline without scope changes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- MIDI exporter complete and tested
- Ready for integration with file download UI
- Pattern established for other export formats (PDF, MusicXML)

---
*Phase: 06-export-capabilities*
*Completed: 2026-01-31*
