---
phase: 06-export-capabilities
plan: 05
subsystem: ui
tags: [react, export, dropdown, audio-preview, hooks]

# Dependency graph
requires:
  - phase: 06-01-PLAN
    provides: midi-exporter package with compositionToMidiBlob
  - phase: 06-02-PLAN
    provides: pdf-exporter package with exportSheetMusicToPdf
provides:
  - ExportDropdown component with MIDI/PDF/Audio options
  - AudioPreview component with play/pause and download
  - useExport hook with export functions and progress state
  - Download utilities for browser file saves
affects: [web-ui, toolbar-integration, export-workflow]

# Tech tracking
tech-stack:
  added: [midi-exporter@workspace, pdf-exporter@workspace]
  patterns: [React hooks for export state, dropdown with outside click, progress bar]

key-files:
  created:
    - apps/web/src/utils/download.ts
    - apps/web/src/hooks/useExport.ts
    - apps/web/src/components/ExportDropdown.tsx
    - apps/web/src/components/ExportDropdown.css
    - apps/web/src/components/AudioPreview.tsx
    - apps/web/src/components/AudioPreview.css
  modified:
    - apps/web/package.json

key-decisions:
  - "Vite uses import.meta.env, not process.env (VITE_API_URL)"
  - "Separate CSS files following existing component patterns"
  - "Unicode symbols for play/pause instead of emoji for cross-platform"

patterns-established:
  - "useExport hook pattern: export functions with progress/error state"
  - "Audio preview: URL.createObjectURL for blob playback"
  - "Dropdown outside click: useEffect with mousedown listener"

# Metrics
duration: 2min
completed: 2026-01-31
---

# Phase 06 Plan 05: Export UI Summary

**Export dropdown UI with MIDI/PDF/Audio options, useExport hook for client-side export, AudioPreview for playback before download**

## Performance

- **Duration:** 2 min
- **Started:** 2026-01-31T03:10:09Z
- **Completed:** 2026-01-31T03:12:34Z
- **Tasks:** 2
- **Files created:** 6

## Accomplishments

- Created download utilities (downloadBlob, fetchWithProgress)
- Created useExport hook with exportMidi, exportPdf, exportAudio functions
- ExportDropdown with format selection, quality selector, progress bar
- AudioPreview component for previewing rendered audio before download
- All components pass TypeScript type checking

## Task Commits

Each task was committed atomically:

1. **Task 1: Create export utilities and hook** - `10e9ea5` (feat)
2. **Task 2: Create ExportDropdown and AudioPreview components** - `6627ccc` (feat)

## Files Created/Modified

- `apps/web/src/utils/download.ts` - downloadBlob and fetchWithProgress utilities
- `apps/web/src/hooks/useExport.ts` - Export hook with state management
- `apps/web/src/components/ExportDropdown.tsx` - Dropdown UI component
- `apps/web/src/components/ExportDropdown.css` - Dropdown styles
- `apps/web/src/components/AudioPreview.tsx` - Audio player component
- `apps/web/src/components/AudioPreview.css` - Audio player styles
- `apps/web/package.json` - Added midi-exporter and pdf-exporter dependencies

## Decisions Made

1. **Vite environment variables** - Used `import.meta.env.VITE_API_URL` instead of `process.env.NEXT_PUBLIC_API_URL` since web app is Vite-based
2. **Separate CSS files** - Followed existing component pattern (e.g., Toolbar.css) instead of styled-jsx
3. **Unicode symbols** - Used Unicode characters for play/pause buttons for better cross-platform compatibility

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all tasks completed successfully.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Export UI components ready for toolbar integration
- useExport hook provides clean API for components
- Audio export requires backend API (06-04) for server-side rendering
- PDF/MIDI exports work client-side using workspace packages

---
*Phase: 06-export-capabilities*
*Completed: 2026-01-31*
