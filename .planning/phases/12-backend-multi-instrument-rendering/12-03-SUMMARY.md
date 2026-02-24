---
phase: 12-backend-multi-instrument-rendering
plan: 03
subsystem: api, audio
tags: [sfizz, multi-instrument, stem-mixing, ffmpeg, export-pipeline, backend-rendering]

# Dependency graph
requires:
  - phase: 12-01
    provides: compositionToMultiTrackMidi for per-track MIDI generation
  - phase: 12-02
    provides: getBackendInstrumentMapping, resolveInstrumentSfzPath for SFZ path resolution
provides:
  - Multi-instrument export pipeline in exportService.ts
  - SfizzRenderer per-track rendering via trackNumber option
  - stemMixer.ts with mixWavStems (ffmpeg amix) and applyGainToWav
  - Per-instrument gain normalization before stem mixing
affects: [12-04, backend-rendering, export-pipeline]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Per-track sfizz rendering with -t flag for multi-track MIDI"
    - "ffmpeg amix with normalize=0 for calibrated stem mixing"
    - "Per-instrument gain applied before mixing, reverb/normalization after"

key-files:
  created:
    - packages/audio-renderer/src/stemMixer.ts
  modified:
    - packages/audio-renderer/src/SfizzRenderer.ts
    - packages/audio-renderer/src/index.ts
    - apps/backend/src/services/exportService.ts
    - apps/backend/src/routes/export.ts

key-decisions:
  - "sfizz track number formula: composition track i -> sfizz track i+2 (meta=1, first note=2)"
  - "normalize=0 in amix preserves calibrated per-instrument gain levels"
  - "SOUNDFONTS_DIR env var replaces SALAMANDER_SFZ_PATH for multi-library support"
  - "Health endpoint returns soundfontsDir instead of single SFZ path"

patterns-established:
  - "Per-track rendering: render each track independently with instrument-specific SFZ, then mix"
  - "Gain-then-mix pattern: apply per-instrument gain normalization before mixing stems"
  - "Single-stem shortcut: mixWavStems returns buffer directly for single-track compositions"

# Metrics
duration: 4min
completed: 2026-02-24
---

# Phase 12 Plan 03: Multi-Instrument Export Pipeline Summary

**Per-instrument sfizz rendering with SFZ path resolution, stem mixing via ffmpeg amix, and gain normalization in the backend export pipeline**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-24T15:29:43Z
- **Completed:** 2026-02-24T15:33:29Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments
- Export pipeline now renders each track with its dedicated SFZ instrument via sfizz, replacing single-piano-for-all rendering
- SfizzRenderer extended with trackNumber option for per-track MIDI rendering using sfizz_render's -t flag
- New stemMixer.ts provides ffmpeg-based WAV stem mixing (amix with normalize=0) and per-instrument gain adjustment
- Backward compatible: single-track piano compositions work without changes (single stem bypasses mixing)

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend SfizzRenderer to support per-track rendering** - `b832396` (feat)
2. **Task 2: Create stemMixer.ts with WAV mixing and gain adjustment** - `7d14dbf` (feat)
3. **Task 3: Rewrite exportService for multi-instrument sfizz rendering** - `6a0a319` (feat)

## Files Created/Modified
- `packages/audio-renderer/src/SfizzRenderer.ts` - Added trackNumber option to SfizzRenderOptions, passes -t flag to sfizz_render
- `packages/audio-renderer/src/stemMixer.ts` - Created: mixWavStems (ffmpeg amix, normalize=0) and applyGainToWav (ffmpeg volume filter)
- `packages/audio-renderer/src/index.ts` - Added exports for mixWavStems, applyGainToWav, StemMixOptions
- `apps/backend/src/services/exportService.ts` - Rewrote to use compositionToMultiTrackMidi, per-track sfizz rendering, stem mixing pipeline
- `apps/backend/src/routes/export.ts` - Updated health endpoint to return soundfontsDir instead of path

## Decisions Made
- sfizz track number = composition track index + 2 (meta track is 1, first note track is 2 in sfizz's 1-indexed scheme)
- amix normalize=0 preserves calibrated per-instrument gain values rather than auto-normalizing
- SOUNDFONTS_DIR environment variable replaces SALAMANDER_SFZ_PATH, defaulting to './soundfonts' -- supports multi-library directory structure
- Health endpoint property renamed from `soundfontPath` to `soundfontsDir` to reflect multi-instrument architecture

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated health endpoint property name**
- **Found during:** Task 3 (exportService rewrite)
- **Issue:** getRendererInfo changed from `path` to `soundfontsDir`, but the health route in export.ts still referenced `rendererInfo.path`
- **Fix:** Updated export.ts health endpoint to use `rendererInfo.soundfontsDir`
- **Files modified:** apps/backend/src/routes/export.ts
- **Verification:** Backend build succeeds
- **Committed in:** 6a0a319 (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Essential for correctness. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Export pipeline is fully wired for multi-instrument rendering
- Ready for Plan 12-04 (testing and verification of the complete pipeline)
- All 21 backend tests pass, all 38 midi-exporter tests pass
- Pre-existing issues (AudioConverter.test.ts type error, MidiExporter.ts unused param) are unrelated

## Self-Check: PASSED
