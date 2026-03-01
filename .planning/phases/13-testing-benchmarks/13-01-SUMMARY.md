---
phase: 13-testing-benchmarks
plan: 01
subsystem: testing
tags: [mir_eval, accuracy, precision, recall, f-measure, midi, transcription, benchmarks]

# Dependency graph
requires:
  - phase: 03.2-transcription-pipeline
    provides: "transcribeMidi pipeline, toComposition converter, key detector, fixture generators"
provides:
  - "evaluateNoteAccuracy function computing precision/recall/F-measure"
  - "matchNotes with configurable onset/offset/pitch tolerance per mir_eval"
  - "Accuracy test suite for note pitch, key detection, and rhythm/duration"
  - "NoteEvent/MatchedPair/AccuracyResult types for accuracy evaluation"
affects: [13-testing-benchmarks, regression-suite, ci-pipeline]

# Tech tracking
tech-stack:
  added: []
  patterns: [mir_eval note matching, greedy onset-based matching, accuracy scoring 0-1]

key-files:
  created:
    - packages/midi-transcriber/src/accuracy/metrics.ts
    - packages/midi-transcriber/src/accuracy/noteMatching.ts
    - packages/midi-transcriber/src/accuracy/index.ts
    - packages/midi-transcriber/src/__tests__/accuracy/noteAccuracy.test.ts
    - packages/midi-transcriber/src/__tests__/accuracy/keyDetection.test.ts
    - packages/midi-transcriber/src/__tests__/accuracy/rhythmAccuracy.test.ts
  modified: []

key-decisions:
  - "50ms default onset tolerance per mir_eval standard for note matching"
  - "Offset tolerance: max(50ms, 20% of reference duration) per mir_eval standard"
  - "Greedy matching sorted by onset time -- each note matches at most once"
  - "13 major key entries (including F#/Gb enharmonic) for comprehensive key detection testing"
  - "parsedNotesToNoteEvents helper bridges ParsedMIDI format to accuracy NoteEvent format"

patterns-established:
  - "Accuracy scoring pattern: evaluateNoteAccuracy returns 0-1 scores for precision/recall/F-measure"
  - "Test fixtures pattern: generateMajorKeyMidi and generateFixedDurationMidi for controlled accuracy tests"
  - "Console logging pattern: accuracy tests log numeric scores for regression tracking visibility"

# Metrics
duration: 3min
completed: 2026-03-01
---

# Phase 13 Plan 01: MIDI Accuracy Metrics Summary

**Precision/recall/F-measure accuracy metrics with mir_eval note matching and 13-test accuracy suite covering note pitch, key detection, and rhythm quantization**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-01T03:18:19Z
- **Completed:** 2026-03-01T03:21:56Z
- **Tasks:** 2
- **Files created:** 6

## Accomplishments
- Accuracy metrics module with evaluateNoteAccuracy computing precision, recall, and F-measure
- Note matching with configurable onset/offset/pitch tolerance following mir_eval methodology
- Accuracy test suite achieving F=1.000 on note extraction, 92.3% on key detection, 100% on rhythm quantization
- All 187 tests pass (174 existing + 13 new accuracy tests)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create accuracy metrics module with note matching** - `242fdaf` (feat)
2. **Task 2: Create accuracy test suite for note, key, and rhythm accuracy** - `8b87626` (test)

## Files Created/Modified
- `packages/midi-transcriber/src/accuracy/noteMatching.ts` - NoteEvent/MatchedPair types and greedy onset-based matchNotes algorithm
- `packages/midi-transcriber/src/accuracy/metrics.ts` - AccuracyResult type and evaluateNoteAccuracy with precision/recall/F-measure
- `packages/midi-transcriber/src/accuracy/index.ts` - Barrel exports for accuracy module
- `packages/midi-transcriber/src/__tests__/accuracy/noteAccuracy.test.ts` - Note pitch/onset accuracy tests (F=1.0 on all)
- `packages/midi-transcriber/src/__tests__/accuracy/keyDetection.test.ts` - Key signature inference accuracy (12/13 correct)
- `packages/midi-transcriber/src/__tests__/accuracy/rhythmAccuracy.test.ts` - Duration quantization accuracy (100% on all)

## Decisions Made
- Default 50ms onset tolerance per mir_eval standard -- industry-standard threshold for music information retrieval
- Offset tolerance uses max(50ms, 20% of reference duration) per mir_eval -- handles long notes proportionally
- Greedy matching sorted by onset time -- simple O(n*m) algorithm, adequate for test-sized datasets
- 13 major key entries including F#/Gb enharmonic pair -- Db major correctly detected as C# (enharmonic, not wrong)
- parsedNotesToNoteEvents bridges ParsedMIDI format to accuracy NoteEvent -- keeps accuracy module decoupled from parser types

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## Baseline Accuracy Scores

These scores establish the baseline for regression tracking:

| Test | Metric | Score |
|------|--------|-------|
| C major scale | F-measure | 1.000 |
| Multi-track (33 notes) | F-measure | 1.000 |
| Dense passage (64 notes) | F-measure | 1.000 |
| Key detection (12 major keys) | Accuracy | 92.3% (12/13) |
| Quarter note quantization | Accuracy | 100% (8/8) |
| Eighth note quantization | Accuracy | 100% (16/16) |
| Mixed duration types | Types found | 3/3 |
| Dense 16th notes | Note count | 64/64 |

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Accuracy metrics module ready for use by regression suite (Plan 13-02+)
- NoteEvent type can bridge to audio verification tool
- Baseline scores established for all test categories

## Self-Check: PASSED

- All 6 created files verified present on disk
- Both task commits verified in git log (242fdaf, 8b87626)
- All 187 tests passing (174 existing + 13 new)

---
*Phase: 13-testing-benchmarks*
*Completed: 2026-03-01*
