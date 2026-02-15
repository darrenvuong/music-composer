# Refactoring Plan v2

*Created: 2026-02-15*
*Status: In Progress (R0 uncommitted)*
*Builds on: refactoring-execution.md (R1-R8 complete)*

## Objective

Systematic refactoring to eliminate cross-package duplication, decompose oversized components/hooks, establish CSS design tokens, and clean package boundaries. No UX or behavior changes.

## Phases

### Phase R0: Validate & Commit In-Progress Work ← CURRENT
**Status:** Code written, not committed
**Goal:** Validate, clean up, and commit the uncommitted refactoring work
**Risk:** Low — code appears complete, just needs test verification

**Already done (uncommitted):**
- [x] Extract `useClickOutside` hook (from ExportDropdown, InstrumentBrowser)
- [x] Extract `useOperationLock` hook (from ExportDropdown, NotationEditor, usePlaybackState)
- [x] Extract `usePreviewPlayback` hook (from InstrumentPreview, SoundEffectPicker)
- [x] Wire all 5 consuming components to use new hooks
- [x] Build lazy-load demo registry (`utils/demos/index.ts`)
- [x] Copy demo data files to `utils/demos/` subdirectory

**Remaining to commit:**
- [ ] Delete old demo files from `utils/` root (demoSongs.ts, generatedDemos.ts, multiTrackDemo.ts, newInstrumentsDemo.ts)
- [ ] Verify no remaining imports point to old locations
- [ ] Run `pnpm test` — all tests pass
- [ ] Run `pnpm build` — build succeeds
- [ ] Commit with descriptive message

**Files:**
- New: `hooks/useClickOutside.ts`, `hooks/useOperationLock.ts`, `hooks/usePreviewPlayback.ts`
- New: `utils/demos/demoSongs.ts`, `utils/demos/generatedDemos.ts`, `utils/demos/multiTrackDemo.ts`, `utils/demos/newInstrumentsDemo.ts`
- Modified: `ExportDropdown.tsx`, `InstrumentBrowser.tsx`, `InstrumentPreview.tsx`, `NotationEditor.tsx`, `SoundEffectPicker.tsx`, `hooks/index.ts`, `hooks/usePlaybackState.ts`, `utils/demos/index.ts`
- Delete: `utils/demoSongs.ts`, `utils/generatedDemos.ts`, `utils/multiTrackDemo.ts`, `utils/newInstrumentsDemo.ts`

---

### Phase R1: Kill Cross-Package Duplication
**Goal:** Single source of truth for duration, pitch, and constant utilities
**Risk:** Low — replacing private functions with imports from canonical locations
**Depends on:** R0

**Tasks:**
- [ ] audio-bridge/notePlayer.web.ts: delete local `durationToSeconds`, import from music-engine
- [ ] audio-bridge/notePlayer.ts: delete local `durationToSeconds`, import from music-engine
- [ ] audio-bridge/stemExport.ts: delete local `durationToSeconds`, import from music-engine
- [ ] audio-bridge/notePlayer.web.ts: delete local `pitchToMidi`, import from music-engine
- [ ] audio-bridge/stemExport.ts: delete local `pitchToMidi`, import from music-engine
- [ ] audio-bridge/notePlayer.web.ts: delete local `noteOffsets` constant, use STEP_SEMITONES from music-engine
- [ ] creative-input/rhythm/rhythmQuantizer.ts: delete local `durationToBeats`, import from music-engine
- [ ] midi-transcriber/toComposition.ts: evaluate replacing local PITCH_CLASS_MAP with music-engine lookup
- [ ] Update audio-bridge package.json to declare music-engine as dependency (if not already)
- [ ] Run full test suite to verify no behavior changes

**Impact:** ~12 duplicate implementations eliminated, ~80 lines removed

---

### Phase R2: Decompose NotationEditor (1,331 → ~800 lines)
**Goal:** Break god component into testable, focused modules
**Risk:** Medium — large refactor but same behavior
**Depends on:** R0 (useOperationLock already wired in from R0)

**Tasks:**
- [ ] Extract `useEditorState()` hook — consolidate 25+ individual store subscriptions into structured return object (`composition`, `editor`, `ui` groups). Eliminates ~90 lines of boilerplate.
- [ ] Extract `useSelectedElement()` hook — unify 3 duplicate element lookup methods (`findSelectedElement`, `getSelectedElementArticulations`, `getSelectedElementDynamic`) into single hook with memoized traversal.
- [ ] Extract `useKeyboardShortcuts()` hook — move 57-line keyboard handler out of component. Takes action callbacks as params.
- [ ] Extract `useDemoLoader()` hook — move 115 lines of demo song conversion logic (tuplet creation, measure grouping, beat calculation) to standalone hook.
- [ ] Extract `useEditorPlayback()` hook — move play/pause/stop/metronome handling. Already partially started with `useOperationLock` from R0.
- [ ] Extract `handlePianoRollMeasuresChange` to utility function — deeply nested object spread (20 lines) belongs in a pure function.
- [ ] Extract stave/part access pattern to utility: `getMeasuresForTrack(track)` — appears 5+ times across NotationEditor and ScoreView.

**Impact:** NotationEditor 1,331 → ~800 lines, 5 new testable hooks

---

### Phase R3: CSS Design Tokens & Shared Classes
**Goal:** Replace 32 hardcoded colors, deduplicate 20+ component patterns
**Risk:** Low — visual-only changes, easy to verify
**Depends on:** None (independent of R0-R2)

**Tasks:**
- [ ] Create `apps/web/src/styles/variables.css` with design tokens:
  - Colors: `--color-primary` (#673ab7), `--color-success` (#4caf50), `--color-warning` (#ff9800), `--color-danger` (#f44336), neutrals
  - Spacing: `--space-xs` (4px), `--space-sm` (8px), `--space-md` (12px), `--space-lg` (16px)
  - Radius: `--radius-sm` (4px), `--radius-md` (6px), `--radius-lg` (8px), `--radius-circle` (50%)
  - Z-index: `--z-base` (100), `--z-panel` (1000), `--z-modal` (2000)
  - Transitions: `--transition-fast` (all 0.15s ease)
  - Shadows: `--shadow-sm`, `--shadow-md`, `--shadow-lg`
- [ ] Import variables.css in app entry point
- [ ] Replace hardcoded hex colors across 20 CSS files (32 instances of #673ab7 alone)
- [ ] Extract shared `.modal-overlay` class (replaces 3 duplicate overlay patterns)
- [ ] Extract shared `.preview-btn` class (replaces 3 duplicate 36px circle button patterns)
- [ ] Extract shared `.filter-pill` class (replaces 4 duplicate pill button patterns)

**Impact:** Themeable, ~20-30% CSS reduction through deduplication

---

### Phase R4: Split Oversized Hooks
**Goal:** Break 3 largest hooks into focused, testable modules
**Risk:** Medium — touches core logic but no behavior changes
**Depends on:** R0 (useOperationLock and usePreviewPlayback already extracted)

**Already done in R0:**
- [x] Extract `useOperationLock` — replaces 3 manual ref-based locks
- [x] Extract `usePreviewPlayback` — deduplicates InstrumentPreview + SoundEffectPicker
- [x] Extract `useClickOutside` — deduplicates ExportDropdown + InstrumentBrowser

**Remaining:**

**R4a: Split useCompositionActions (565 → 4 hooks)**
- [ ] Extract `useScheduledNotes()` — `getScheduledNotes` + `processVoiceMeasures` (207 lines)
- [ ] Extract `useCompositionEvents()` — `getPedalEvents`, `getVolumeEvents`, `getHairpinEvents`
- [ ] Extract `useElementOperations()` — `appendElement`, `updateElementById`, `deleteElementById`
- [ ] Extract `getVoiceFromTrack()` utility — consolidate stave/part fallback pattern (appears 3x)
- [ ] Extract `calculateNoteVelocity()` utility — duplicated for notes vs chords
- [ ] Keep `useCompositionActions()` as facade that spreads the specialized hooks

**R4b: Split usePitchDetection (421 → 2 hooks)**
- [ ] Extract `useAudioAnalyzer()` — manage 7 audio-related refs (audioContext, analyser, source, mediaStream, animationFrame, detector, pitchBuffer)
- [ ] Extract `usePitchRecorder()` — recording state management, pitch tracking, timing

**R4c: Clean up useAudio (345 lines)**
- [ ] Replace manual `isOperatingRef` with `useOperationLock` (hook exists from R0)
- [ ] Remove debug `console.log` statements (lines 181, 194, 219-225)
- [ ] Memoize `trackVolumes` Map construction
- [ ] Extract grace note scheduling to utility function

**R4d: Deduplicate useExport (199 lines)**
- [ ] Extract `executeExport(name, fn, onProgress?)` wrapper — 3 export methods share identical try/catch/lock/setState pattern
- [ ] Extract `getExportErrorMessage(error)` — ApiError handling duplicated 3x

**R4e: Deduplicate useClipboard (170 lines)**
- [ ] Extract `clipboardWrite(data, setHasData)` — 3 copy methods have identical try/catch blocks

**Impact:** useCompositionActions 565 → 4 focused hooks (~120 lines each). usePitchDetection 421 → 2 hooks. useAudio/useExport/useClipboard cleaned up.

---

### Phase R5: Package Boundary Cleanup
**Goal:** Fix misplaced code and leaky abstractions across packages
**Risk:** Medium — package restructuring requires careful dependency management
**Depends on:** R1

**Tasks:**

**R5a: Move velocityCurve to proper home**
- [ ] Move `audio-bridge/velocityCurve.ts` to `audio-renderer/src/velocityCurve.ts` (velocity is a rendering concern)
- [ ] Update audio-renderer to export from local file instead of re-exporting from audio-bridge
- [ ] Update audio-bridge to import from audio-renderer if it still needs the function
- [ ] Remove cross-package re-export chain

**R5b: Split compositionActions by domain (386 → 5 files)**
- [ ] `store/actions/elementActions.ts` — element CRUD (~80 lines)
- [ ] `store/actions/measureActions.ts` — measure add/remove (~60 lines)
- [ ] `store/actions/hairpinActions.ts` — hairpin events (~50 lines)
- [ ] `store/actions/sectionActions.ts` — section CRUD (~60 lines)
- [ ] `store/actions/arrangementActions.ts` — arrangement blocks (~70 lines)
- [ ] `store/actions/index.ts` — spread all into single actions object
- [ ] Rename `updateHelpers.ts` to `updateStrategies.ts` (it's utilities, not actions)

**R5c: Backend ExportService cleanup**
- [ ] Convert module-level `let initialized` to class-based `ExportService` with internal state
- [ ] Extract validation constants (`VALID_FORMATS`, `VALID_QUALITIES`) to shared constants file
- [ ] Extract filename sanitization to utility function
- [ ] Extract reverb config (`{ decay: 2.0, wetMix: 0.15 }`) to named constants

**Impact:** Clean dependency graph, testable service, domain-organized store

---

### Phase R6: Component Consolidation & Bundle Cleanup
**Goal:** Eliminate duplicate components and reduce bundle size
**Risk:** Low-Medium — component changes but same UX
**Depends on:** R0 (demo file moves already done)

**Already done in R0:**
- [x] Demo lazy-load registry built
- [x] Demo files copied to `utils/demos/` subdirectory

**Remaining:**

**R6a: Delete old demo files (finish R0 cleanup)**
- [ ] Delete `utils/demoSongs.ts` (372KB), `utils/generatedDemos.ts` (1.18MB), `utils/multiTrackDemo.ts`, `utils/newInstrumentsDemo.ts`
- [ ] Verify `utils/demos/index.ts` is the only entry point
- [ ] Main bundle reduction: ~1.5MB

**R6b: Consolidate InstrumentBrowser + InstrumentPicker**
- [ ] Create generic `BrowserPanel<T>` with search, filter, grid rendering
- [ ] InstrumentBrowser and InstrumentPicker become thin wrappers
- [ ] Deduplicate search, family filter, and instrument list rendering

**R6c: Split EditingPanel into sub-components**
- [ ] Extract `<ButtonGrid>` — repeated button grid pattern (3 instances)
- [ ] Extract `<HairpinControl>` — conditional hairpin UI
- [ ] Group 28 props into 5 prop objects (panel, noteEntry, expression, settings, actions)

**R6d: Remaining anti-pattern cleanup**
- [ ] TrackPanel: replace manual ref lock with `useOperationLock`
- [ ] Replace 3 instances of `setTimeout(..., 0)` hack (useCursor, useInstrumentLoading, usePitchDetection) with proper useEffect or direct callbacks

**Impact:** ~1.5MB bundle reduction, fewer components to maintain

---

## Execution Order

```
R0 (commit in-progress) ──→ R1 (cross-package duplication)
         │                            │
         │                            ↓
         │                   R5 (package boundaries)
         │
         ├──→ R2 (NotationEditor decomposition)
         │
         ├──→ R3 (CSS tokens) ← independent, can run anytime
         │
         ├──→ R4 (hook splits) ← R0 partial work already done
         │
         └──→ R6 (component consolidation) ← R0 partial work already done
```

R3 is fully independent. R1 should precede R5 (fix duplication before moving code). R2, R4, R6 can run in parallel after R0.

## Metrics (Before → After)

| Metric | Before | After (projected) |
|--------|--------|-------------------|
| NotationEditor.tsx | 1,331 lines | ~800 lines |
| useCompositionActions.ts | 565 lines | ~120 lines (facade) |
| usePitchDetection.ts | 421 lines | ~200 lines + 2 extracted hooks |
| Cross-package duplications | 12 | 0 |
| Hardcoded CSS colors | 32 | 0 (design tokens) |
| Duplicated CSS patterns | 10+ | 3 shared classes |
| Demo data in main bundle | ~1.5MB | 0 (lazy loaded) |
| compositionActions.ts | 386 lines | 5 files × ~70 lines |

## Testing Protocol

After each sub-phase:
1. `pnpm test` — all tests pass
2. `pnpm build` — build succeeds
3. Manual smoke test: notation renders, playback works, export works
4. Commit with descriptive message
