---
phase: 06-export-capabilities
plan: 04
subsystem: api
tags: [express, audio, export, wav, mp3, backend]

# Dependency graph
requires:
  - phase: 06-01
    provides: MIDI exporter for composition-to-MIDI conversion
  - phase: 06-03
    provides: Audio renderer with FluidSynth for WAV generation and FFmpeg for MP3 conversion
provides:
  - POST /api/export/audio endpoint for server-side audio rendering
  - GET /api/export/health endpoint for service status
  - Export service with renderCompositionToAudio function
affects: [mobile-export, web-export, sharing-features]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Lazy initialization pattern for synthesizer
    - Service layer for export orchestration
    - Streaming response with proper CORS headers

key-files:
  created:
    - apps/backend/src/routes/export.ts
    - apps/backend/src/services/exportService.ts
    - apps/backend/.env.example
    - apps/backend/assets/soundfonts/.gitkeep
  modified:
    - apps/backend/src/index.ts
    - apps/backend/package.json
    - packages/audio-renderer/src/FluidSynthRenderer.ts
    - packages/midi-exporter/src/MidiExporter.ts

key-decisions:
  - "Lazy initialization for synthesizer - only load soundfont on first request"
  - "50mb JSON body limit for large compositions"
  - "SOUNDFONT_PATH env var with default to ./assets/soundfonts/SalamanderGrandPiano.sf2"

patterns-established:
  - "Export service pattern: composition -> MIDI -> WAV -> optional MP3"
  - "Health endpoint pattern: /api/{resource}/health for service status"
  - "Content-Disposition header for proper download filenames"

# Metrics
duration: 3min
completed: 2026-01-31
---

# Phase 6 Plan 4: Backend Export API Summary

**Express API routes for server-side audio rendering with FluidSynth via midi-exporter and audio-renderer packages**

## Performance

- **Duration:** 3 min
- **Started:** 2026-01-31T03:09:55Z
- **Completed:** 2026-01-31T03:12:33Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- POST /api/export/audio endpoint accepts composition JSON, renders via FluidSynth, returns MP3/WAV
- GET /api/export/health endpoint checks synthesizer and soundfont availability
- Export service integrates midi-exporter and audio-renderer workspace packages
- Proper CORS and download headers for browser-based audio downloads

## Task Commits

Each task was committed atomically:

1. **Task 1: Create export service with audio rendering** - `20919ea` (feat)
2. **Task 2: Create export API routes** - `2c27657` (feat)

## Files Created/Modified

- `apps/backend/src/services/exportService.ts` - Audio rendering orchestration service
- `apps/backend/src/routes/export.ts` - Express routes for audio export
- `apps/backend/src/index.ts` - Mount export routes at /api/export
- `apps/backend/package.json` - Add midi-exporter and audio-renderer dependencies
- `apps/backend/.env.example` - Document SOUNDFONT_PATH configuration
- `apps/backend/assets/soundfonts/.gitkeep` - Directory for soundfont files
- `packages/audio-renderer/src/FluidSynthRenderer.ts` - Fix ArrayBuffer type assertion
- `packages/midi-exporter/src/MidiExporter.ts` - Fix ArrayBuffer type assertion

## Decisions Made

- **Lazy initialization:** Synthesizer and soundfont loaded on first request, not at startup. Reduces cold start time.
- **50mb JSON limit:** Increased from default to accommodate large compositions with many notes.
- **Soundfont path configuration:** Environment variable with sensible default path.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed ArrayBuffer type assertions in audio-renderer and midi-exporter**
- **Found during:** Task 1 (type-check verification)
- **Issue:** TypeScript error TS2345 - `ArrayBufferLike` not assignable to `ArrayBuffer` in both packages
- **Fix:** Added explicit `as ArrayBuffer` type assertions for `buffer.slice()` results
- **Files modified:** packages/audio-renderer/src/FluidSynthRenderer.ts, packages/midi-exporter/src/MidiExporter.ts
- **Verification:** `pnpm --filter backend type-check` passes
- **Committed in:** 20919ea (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Type fix necessary for compilation. No scope creep.

## Issues Encountered

None - plan executed as specified after fixing the blocking type issue.

## User Setup Required

**External services require manual configuration:**

1. **Download Salamander Grand Piano soundfont:**
   - https://musical-artifacts.com/artifacts/483
   - https://freepats.zenvoid.org/Piano/SalamanderGrandPiano/

2. **Place soundfont file:**
   - Copy `.sf2` file to `apps/backend/assets/soundfonts/SalamanderGrandPiano.sf2`
   - Or set `SOUNDFONT_PATH` environment variable to custom location

3. **Install FFmpeg** (for MP3 conversion):
   - macOS: `brew install ffmpeg`
   - Ubuntu: `apt-get install ffmpeg`
   - Windows: `choco install ffmpeg`

4. **Verify setup:**
   ```bash
   pnpm --filter backend dev
   curl http://localhost:3000/api/export/health
   # Should return: {"status":"ok","soundfontLoaded":true}
   ```

## Next Phase Readiness

- Backend export API ready for client integration
- Web and mobile apps can POST compositions to `/api/export/audio`
- Requires soundfont setup before audio export works
- FFmpeg required for MP3 format (WAV works without it)

---
*Phase: 06-export-capabilities*
*Completed: 2026-01-31*
