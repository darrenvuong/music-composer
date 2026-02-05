---
phase: 09-quality-improvements
plan: 03
subsystem: backend
tags: [cors, backend, express, export]

dependency-graph:
  requires: []
  provides:
    - CORS configuration for audio export
    - Request logging for export endpoints
  affects:
    - 09-04 (velocity curves)
    - 09-06 (PDF export)

tech-stack:
  added: []
  patterns:
    - Specific origin CORS configuration
    - Request logging middleware

key-files:
  created: []
  modified:
    - apps/backend/src/index.ts
    - apps/backend/src/routes/export.ts
    - apps/backend/src/services/exportService.ts
    - apps/backend/package.json
    - packages/midi-exporter/src/MidiExporter.ts

decisions:
  - key: "cors-configuration"
    choice: "Specific origins instead of wildcard"
    rationale: "More secure, production-ready configuration"
  - key: "backend-music-engine-removal"
    choice: "Remove music-engine from backend dependencies"
    rationale: "Backend doesn't need react-native via music-engine's storage layer"

metrics:
  duration: 6min
  completed: 2026-02-05
---

# Phase 09 Plan 03: MP3 Export CORS Fix Summary

CORS configured with specific origins; discovered actual issue was soundfont path not CORS

## What Was Delivered

### Task 1: Diagnose CORS Issue
**Finding: CORS was NOT the problem**

Diagnosis revealed:
1. Default `cors()` middleware was working correctly (returning `Access-Control-Allow-Origin: *`)
2. Preflight OPTIONS requests returned 204 with proper headers
3. The actual issue was HTTP 500 from missing soundfont file (`./assets/soundfonts/SalamanderC5.sf2` didn't exist)

### Task 2: Fix CORS Configuration
Despite CORS working, improved configuration for production readiness:

1. **Proper CORS options** (`apps/backend/src/index.ts`):
   - Specific origins for dev: `['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173']`
   - Production origin via `CORS_ORIGIN` env var or default
   - Explicit methods: `['GET', 'POST', 'OPTIONS']`
   - Allowed headers: `['Content-Type', 'Authorization']`
   - Exposed headers: `['Content-Disposition', 'Content-Length']` for file downloads

2. **Request logging middleware** for export endpoints:
   ```
   [export] Request: { method, path, contentLength, contentType, origin }
   ```

3. **Removed redundant headers** from export route (now handled by middleware)

4. **Fixed soundfont path** from `SalamanderC5.sf2` to `Salamander-C5-Light.sf2`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Backend build failed due to react-native**
- **Found during:** Task 1 (trying to start backend for CORS testing)
- **Issue:** `tsx watch` failed with react-native syntax error. Chain: backend -> midi-exporter -> music-engine -> storage.ts -> react-native
- **Fix:**
  - Removed unused `music-engine` from backend's package.json
  - Changed midi-exporter to import directly from `music-engine/src/pitchUtils` and `music-engine/src/duration` instead of barrel export
- **Files modified:** `apps/backend/package.json`, `packages/midi-exporter/src/MidiExporter.ts`
- **Commit:** 69285c0

**2. [Rule 1 - Bug] Wrong soundfont filename**
- **Found during:** Task 1 (CORS testing returned 500)
- **Issue:** Code referenced `SalamanderC5.sf2` but file is `Salamander-C5-Light.sf2`
- **Fix:** Updated path in exportService.ts
- **Files modified:** `apps/backend/src/services/exportService.ts`
- **Commit:** 69285c0

## Verification Results

| Test | Result |
|------|--------|
| OPTIONS preflight returns 204 | PASS |
| CORS headers present | PASS |
| Access-Control-Allow-Origin: specific origin | PASS |
| Access-Control-Expose-Headers includes download headers | PASS |
| POST requests have CORS headers | PASS |
| Request logging works | PASS |

## Known Issue Not Fixed

**FluidSynth soundfont loading fails with js-synthesizer**
- Error: "Not a RIFF file" when loading soundfont
- The soundfont path is now correct, but js-synthesizer's WASM FluidSynth has issues
- This is an audio rendering bug, not CORS - out of scope for this plan

## Commits

- `69285c0`: fix(09-03): configure CORS and fix backend build

## Next Phase Readiness

The CORS configuration is production-ready. The backend now properly accepts requests from the web app without CORS errors.

**Note:** The actual audio export still returns 500 due to js-synthesizer/FluidSynth issues loading the soundfont. This is a separate audio rendering problem that needs investigation in the audio-renderer package.
