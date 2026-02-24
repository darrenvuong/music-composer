---
phase: 12-backend-multi-instrument-rendering
plan: 02
subsystem: audio, api
tags: [sfz, sfizz, gm, instrument-mapping, audio-renderer, backend-instruments]

# Dependency graph
requires:
  - phase: 11-cdn-asset-hosting-completion
    provides: R2 backend-instruments infrastructure and Salamander upload
provides:
  - BACKEND_INSTRUMENT_MAP mapping all 128 GM instruments + drum-kit to SFZ paths
  - BACKEND_INSTRUMENT_GAIN table for per-instrument level normalization
  - getBackendInstrumentMapping() resolves instrument ID to SFZ path + library + gain
  - resolveInstrumentSfzPath() builds full path within soundfonts directory
  - getRequiredLibraries() identifies which libraries a composition needs
  - Manifest v2 with entries for all 10 SFZ source libraries
  - Download script handling empty sha256 (not-yet-uploaded) libraries gracefully
affects: [12-03, 12-04, backend-rendering, export-pipeline]

# Tech tracking
tech-stack:
  added: []
  patterns: [provisional-sfz-paths, gain-table-baseline, manifest-versioning, graceful-skip-pattern]

key-files:
  created:
    - packages/audio-renderer/src/instrumentMapping.ts
  modified:
    - packages/audio-renderer/src/audioConfig.ts
    - packages/audio-renderer/src/index.ts
    - apps/backend/instruments.json
    - apps/backend/scripts/download-instruments.ts

key-decisions:
  - "All 128 backend gain values start at 1.0 -- calibration after SFZ libraries uploaded and testable"
  - "SFZ paths are provisional best-guesses -- verified against library structure when packaged for R2"
  - "Manifest v2 removes sfzFile field -- each library has multiple SFZ files resolved by instrumentMapping"
  - "Salamander ID changed from salamander-grand-piano to salamander to match library ID in mapping"
  - "lead-square maps to FreePats (synth-square) per INSTRUMENT-SOURCES.md, not discord-gm"

patterns-established:
  - "Provisional SFZ path pattern: best-guess paths with verification comment, finalized on upload"
  - "Empty sha256 skip: libraries with sha256='' gracefully skipped by download script"
  - "Manifest versioning: version field bumped on structural changes (v1->v2)"

# Metrics
duration: 35min
completed: 2026-02-24
---

# Phase 12 Plan 02: Backend Instrument Mapping Summary

**All 128 GM instruments mapped to SFZ file paths across 10 source libraries with gain normalization table and manifest for download**

## Performance

- **Duration:** 35 min
- **Started:** 2026-02-24T14:50:53Z
- **Completed:** 2026-02-24T15:26:21Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments
- BACKEND_INSTRUMENT_GAIN table with all 129 entries (128 GM + drum-kit) at initial 1.0 baseline
- BACKEND_INSTRUMENT_MAP with full SFZ path mappings for every GM instrument across 10 source libraries (Salamander, VPO, VCSL, FreePats, Karoryfer, MTG, Discord GM, Standard Guitar, jSteelDrum, HamOrg)
- Helper functions for resolving SFZ paths, identifying required libraries per composition
- Manifest v2 with entries for all 10 libraries and download script that gracefully skips unuploaded libraries

## Task Commits

Each task was committed atomically:

1. **Task 1: Create BACKEND_INSTRUMENT_GAIN in audioConfig.ts** - `795ebac` (feat)
2. **Task 2: Create instrumentMapping.ts with all 128 SFZ path mappings** - `aade0be` (feat)
3. **Task 3: Update instrument manifest and download script** - `606eb14` (feat)

## Files Created/Modified
- `packages/audio-renderer/src/audioConfig.ts` - Added BACKEND_INSTRUMENT_GAIN table (129 entries at 1.0) and getBackendInstrumentGain() lookup
- `packages/audio-renderer/src/instrumentMapping.ts` - Created with BACKEND_INSTRUMENT_MAP, BackendInstrumentMapping interface, getBackendInstrumentMapping(), resolveInstrumentSfzPath(), getRequiredLibraries()
- `packages/audio-renderer/src/index.ts` - Added exports for gain table, instrument mapping functions, and types
- `apps/backend/instruments.json` - Manifest v2 with all 10 source libraries (Salamander has sha256, 9 others empty)
- `apps/backend/scripts/download-instruments.ts` - Removed sfzFile, added empty-sha256 skip, directory-based post-extraction validation

## Decisions Made
- All backend gain values initialized to 1.0 -- actual calibration requires rendering each instrument with sfizz_render and measuring peak levels against Salamander piano reference. This is deferred until libraries are uploaded to R2.
- SFZ relative paths are provisional based on known library structures from documentation and INSTRUMENT-SOURCES.md. Will need verification when libraries are packaged as tar.gz archives.
- Manifest version bumped from 1 to 2 with sfzFile field removed -- each library contains multiple SFZ files, and the mapping is now handled by instrumentMapping.ts in code rather than the manifest.
- Salamander ID shortened from `salamander-grand-piano` to `salamander` for consistency with the library ID used in the instrument mapping.
- lead-square correctly mapped to FreePats (synth-square) per INSTRUMENT-SOURCES.md, which is the authoritative source for library assignments.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Pre-existing type error in `AudioConverter.test.ts` (missing `getAvailableFormats` mock property) -- unrelated to this plan's changes. Both audioConfig.ts and instrumentMapping.ts compile cleanly under the project tsconfig.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Instrument mapping is ready for the rendering pipeline (Plan 12-03) to use getBackendInstrumentMapping() and resolveInstrumentSfzPath()
- Gain table is ready for stem-level normalization in the mixing pipeline (Plan 12-04)
- Download script is ready to fetch new libraries as they are uploaded to R2 (just add sha256 + sizeBytes to the manifest entry)

## Self-Check: PASSED

All 5 files verified present. All 3 task commits verified in git log.

---
*Phase: 12-backend-multi-instrument-rendering*
*Completed: 2026-02-24*
