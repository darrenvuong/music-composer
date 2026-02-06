---
phase: 10-core-features-expansion
plan: 09
subsystem: editing
tags: [clipboard, copy-paste, keyboard-shortcuts, drum-patterns]

# Dependency graph
requires:
  - phase: 10-06
    provides: Track view modes (notation, piano-roll, drum-grid)
provides:
  - Clipboard utilities for notes, measures, and drum patterns
  - Copy/paste keyboard shortcuts (Ctrl+C, Ctrl+V)
  - ID regeneration for pasted elements (prevents collisions)
affects: [notation-editing, drum-sequencer, undo-system]

# Tech tracking
tech-stack:
  added: []
  patterns: [system clipboard API, clipboard marker prefix, ID regeneration]

key-files:
  created:
    - packages/music-engine/src/clipboard/clipboardUtils.ts
    - packages/music-engine/src/clipboard/index.ts
    - apps/web/src/hooks/useClipboard.ts
  modified:
    - packages/music-engine/src/index.ts
    - apps/web/src/hooks/index.ts
    - apps/web/src/components/NotationEditor.tsx

key-decisions:
  - "Use system clipboard API with custom marker prefix for music data"
  - "Regenerate IDs on paste to prevent collisions"
  - "Context-aware paste: elements in notation/piano-roll, patterns in drum-grid"
  - "structuredClone for deep copying clipboard data"

patterns-established:
  - "Clipboard marker prefix: MUSIC_COMPOSER_CLIPBOARD: for data identification"
  - "Versioned clipboard format for future compatibility"
  - "Hook pattern for clipboard operations with hasData state tracking"

# Metrics
duration: 3min
completed: 2026-02-07
---

# Phase 10 Plan 09: Copy/Paste for Notes and Drum Patterns Summary

**Clipboard utilities with system clipboard API, Ctrl+C/Ctrl+V shortcuts, context-aware paste for notes and drum patterns**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-07
- **Completed:** 2026-02-07
- **Tasks:** 3
- **Files created:** 3
- **Files modified:** 3

## Accomplishments
- Clipboard utilities module in music-engine with serialization and ID regeneration
- useClipboard hook for React components with copy/paste functions
- Keyboard shortcuts Ctrl+C and Ctrl+V integrated into NotationEditor
- Context-aware behavior: copies elements in notation view, drum patterns in drum-grid view

## Task Commits

Each task was committed atomically:

1. **Task 1: Create clipboard utilities with drum pattern support** - `9add721` (feat)
2. **Task 2: Create useClipboard hook with drum pattern support** - `3ac519f` (feat)
3. **Task 3: Integrate clipboard into NotationEditor and DrumSequencer** - `187bb3d` (feat)

## Files Created/Modified
- `packages/music-engine/src/clipboard/clipboardUtils.ts` - Core clipboard functions: serialize, copy, paste, ID regeneration
- `packages/music-engine/src/clipboard/index.ts` - Barrel exports for clipboard module
- `packages/music-engine/src/index.ts` - Added clipboard module export
- `apps/web/src/hooks/useClipboard.ts` - React hook for clipboard operations
- `apps/web/src/hooks/index.ts` - Added useClipboard export
- `apps/web/src/components/NotationEditor.tsx` - Keyboard handlers for Ctrl+C/Ctrl+V

## Decisions Made
- **System clipboard API:** Uses navigator.clipboard for true cross-application copy/paste capability
- **Marker prefix:** `MUSIC_COMPOSER_CLIPBOARD:` prefix identifies music data vs other clipboard content
- **ID regeneration:** All pasted elements get new unique IDs to prevent collisions when pasting into same composition
- **Context-aware paste:** Paste behavior adapts to current view mode (notation vs drum-grid)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None - implementation followed plan specifications.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Copy/paste available via Ctrl+C/Ctrl+V shortcuts
- Paste creates undo point through existing appendElement flow
- Future enhancement: Multi-select copy (copy multiple elements at once)
- Future enhancement: Measure-level copy/paste (currently elements only)
- Future enhancement: Cross-track paste with instrument transposition

---
*Phase: 10-core-features-expansion*
*Completed: 2026-02-07*
