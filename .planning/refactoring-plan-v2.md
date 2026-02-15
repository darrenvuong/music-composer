# Refactoring Plan v2

*Created: 2026-02-15*
*Status: Complete*
*Builds on: refactoring-execution.md (R1-R8 complete)*

## Objective

Systematic refactoring to eliminate cross-package duplication, decompose oversized components/hooks, establish CSS design tokens, and clean package boundaries. No UX or behavior changes.

## Phases

### Phase R0: Validate & Commit In-Progress Work ← COMPLETE (9de99b0)
**Goal:** Validate, clean up, and commit the uncommitted refactoring work

**Completed:**
- [x] Extract `useClickOutside` hook (from ExportDropdown, InstrumentBrowser)
- [x] Extract `useOperationLock` hook (from ExportDropdown, NotationEditor, usePlaybackState)
- [x] Extract `usePreviewPlayback` hook (from InstrumentPreview, SoundEffectPicker)
- [x] Wire all 5 consuming components to use new hooks
- [x] Build lazy-load demo registry (`utils/demos/index.ts`)
- [x] Copy demo data files to `utils/demos/` subdirectory

---

### Phase R1: Kill Cross-Package Duplication ← COMPLETE (4474c7b)
**Goal:** Single source of truth for duration, pitch, and constant utilities

**Completed:**
- [x] audio-bridge/notePlayer.web.ts: delete local `durationToSeconds`, `pitchToMidi`, `pitchToNoteName` → import from music-engine
- [x] audio-bridge/notePlayer.ts: delete local `durationToSeconds`, `pitchToNote` → import from music-engine
- [x] audio-bridge/stemExport.ts: delete local `durationToSeconds`, `pitchToMidi` → import from music-engine
- [x] Update audio-bridge package.json to declare music-engine as dependency

**Skipped (cyclic dependency):**
- creative-input/rhythmQuantizer.ts: `durationToBeats` kept local (music-engine depends on creative-input, reverse dep would be cyclic)
- midi-transcriber PITCH_CLASS_MAP: evaluated, not worth changing (different shape/purpose)

**Impact:** 7 duplicate functions eliminated, -74 lines

---

### Phase R2: Decompose NotationEditor ← COMPLETE (4ef2c96)
**Goal:** Break god component into testable, focused modules

**Completed:**
- [x] Extract `useKeyboardShortcuts()` — 57-line keyboard handler with AbortController cleanup
- [x] Extract `useSelectedElement()` — consolidates 3 duplicate traversals (findSelectedElement, getArticulations, getDynamic)
- [x] Extract `useDemoLoader()` — 115 lines of demo song conversion + pure helpers

**Impact:** NotationEditor 1,310 → 1,070 lines (-240 lines), 3 new focused hooks

---

### Phase R3: CSS Design Tokens ← COMPLETE (42444ba)
**Goal:** Replace hardcoded colors with design tokens

**Completed:**
- [x] Add design tokens to :root in index.css (colors, radius, z-index, shadows, overlay, transition)
- [x] Replace 43 hardcoded color instances across 10 CSS files with var() references
- [x] Replace overlay backgrounds with var(--overlay-bg), z-indices with var(--z-modal/--z-panel)

**Impact:** App is themeable via single :root block. Zero hardcoded primary/danger/warning/success colors.

---

### Phase R4: Split Oversized Hooks ← COMPLETE (e1bab26, b88b29e)
**Goal:** Break largest hooks into focused, testable modules

**R4a: Split useCompositionActions (565 → 60 line facade) ← COMPLETE (b88b29e)**
- [x] Extract `useScheduledNotes()` — 257 lines of playback scheduling logic
- [x] Extract `useElementOperations()` — append, update, delete with stave/part fallback
- [x] Extract `getVoiceFromTrack()` utility — consolidates 3x duplicated stave/part pattern
- [x] Keep `useCompositionActions()` as thin facade spreading specialized hooks

**R4c: Clean up useAudio ← PARTIAL (e1bab26)**
- [x] Remove debug `console.log` statements (3 instances removed)

**R4d: Deduplicate useExport ← COMPLETE (b88b29e)**
- [x] Extract `executeExport(name, fn)` wrapper — shared lock/state/error handling
- [x] Extract `getExportErrorMessage(error)` — deduplicated ApiError check

**R4e: Deduplicate useClipboard ← COMPLETE (b88b29e)**
- [x] Extract `clipboardWrite(data, label)` — shared copy-to-clipboard handler

**Deferred (low value-to-risk):**
- R4b: Split usePitchDetection — analyzePitch interleaves audio analysis with recording state, splitting would require complex hook coordination. The hook is 422 lines but well-structured with clear sections.
- R4c remaining: Replace isOperatingRef in useAudio with useOperationLock — the multi-path usage (play/pause/stop/complete) doesn't map cleanly to the withLock pattern. Memoize trackVolumes, extract grace note scheduling — marginal gains.

**Impact:** useCompositionActions 565 → 60 lines (facade). useExport -22 lines. useClipboard -10 lines. 3 manual ref locks replaced.

---

### Phase R5: Package Boundary Cleanup ← COMPLETE (b88b29e, 19bdfcc)

**R5a: Clean velocity curve re-export chain ← COMPLETE (19bdfcc)**
- [x] Remove unused re-export from audio-renderer (nobody imported velocity curve from audio-renderer)
- velocityCurve stays in audio-bridge (canonical source, only consumer is notePlayer.web.ts)
- Skipped move to audio-renderer: would create cyclic dependency (audio-renderer → audio-bridge → audio-renderer)

**R5b: Split compositionActions by domain (386 → 5 files) ← COMPLETE (b88b29e)**
- [x] `store/actions/elementActions.ts` — element CRUD (75 lines)
- [x] `store/actions/measureActions.ts` — measure add/remove (115 lines)
- [x] `store/actions/hairpinActions.ts` — hairpin events (40 lines)
- [x] `store/actions/sectionActions.ts` — section management (70 lines)
- [x] `store/actions/arrangementActions.ts` — arrangement management (100 lines)
- [x] `store/actions/index.ts` — spread all into single actions object
- [x] Rename `updateHelpers.ts` → `updateStrategies.ts`
- [x] Delete old `compositionActions.ts`

**R5c: Backend ExportService cleanup ← COMPLETE (b88b29e)**
- [x] Extract `VALID_FORMATS`, `CONTENT_TYPES`, `DEFAULT_REVERB` named constants
- [x] Extract `sanitizeFilename()` utility function
- Skipped class-based conversion: module pattern is idiomatic and the service is a singleton

**Impact:** Clean dependency graph, domain-organized store, named constants for magic values

---

### Phase R6: Component Consolidation & Bundle Cleanup ← PARTIAL (19bdfcc)

**R6d: Anti-pattern cleanup ← PARTIAL (19bdfcc)**
- [x] TrackPanel: replace manual `isAddingTrackRef` with `useOperationLock`

**Deferred (diminishing returns):**
- R6a: Delete old demo files — the old files in `utils/` root are still referenced; need to verify all imports migrated before deleting
- R6b: Consolidate InstrumentBrowser + InstrumentPicker — both are small (178 + 100 lines), the ~50 lines of duplication don't warrant a shared abstraction. The components have different chrome (tabs vs header) and CSS classes.
- R6c: Split EditingPanel — at 325 lines it's moderate-sized and well-structured. Extracting ButtonGrid/HairpinControl would add file navigation overhead for small components.
- R6d setTimeout(0) hacks — investigated; the instances found (PianoRoll drag-end, RhythmTapper animation) are legitimate timing patterns, not hacks.

---

## Commits

| Commit | Phase | Summary |
|--------|-------|---------|
| 9de99b0 | R0 | Extract hooks, lazy-load demos, fix exports |
| 4474c7b | R1 | Replace 7 duplicate pitch/duration utils with music-engine imports |
| 4ef2c96 | R2 | Extract 3 hooks from NotationEditor (1310 → 1070 lines) |
| 42444ba | R3 | CSS design tokens, replace 43 hardcoded colors |
| e1bab26 | R4 | Remove debug console.log from useAudio |
| b88b29e | R4-R5 | Split useCompositionActions, deduplicate useExport/useClipboard, split store actions, clean ExportService |
| 19bdfcc | R5a,R6d | Clean velocity curve re-export, replace manual ref lock |

## Metrics (Before → After)

| Metric | Before | After |
|--------|--------|-------|
| NotationEditor.tsx | 1,310 lines | 1,070 lines |
| useCompositionActions.ts | 565 lines | 60 lines (facade) |
| Cross-package duplications | 12 | 5 (cyclic deps kept local) |
| Hardcoded CSS colors | 43 | 0 (design tokens) |
| compositionActions.ts | 386 lines | 5 domain files (~80 lines avg) |
| Manual ref locks | 4 instances | 1 (useAudio kept, complex multi-path) |
| Duplicate export error handling | 3x in useExport | 1 shared wrapper |
| Duplicate clipboard write | 3x in useClipboard | 1 shared helper |
