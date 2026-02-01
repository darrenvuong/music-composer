# Refactoring Execution Plan

*Started: 2026-02-02*
*Status: In Progress*

## Objective

Refactor frontend codebase for modularity without changing visual design or UX. Enable:
- Alternative notation views (piano roll, guitar tab)
- Additional input methods (MIDI keyboard)
- Easier UX changes in Phase 8

## Phases

### Phase R1: Core Utilities Extraction ✅ COMPLETE
**Goal:** Extract duplicated utilities into shared modules
**Risk:** Low - pure functions, easy to test
**Files:** New utilities, minor imports changes

- [x] Extract `pitchToMidi` / `midiToPitch` utilities (already in music-engine/pitchUtils.ts)
- [x] Create trackUtils.ts with `getActiveTracks`, `applyTrackVolume`, helpers
- [x] Extract `durationToBeats`, `durationToSeconds`, `beatsToSeconds` to duration.ts
- [x] Update MidiExporter to import from music-engine
- [x] Fix Fraction type for NodeNext compatibility
- [x] Add comprehensive tests for all utilities

### Phase R2: Renderer Interface & Types ✅ COMPLETE
**Goal:** Define abstractions before implementing
**Risk:** Low - types only, no runtime changes
**Files:** New type definitions

- [x] Create `NotationRenderer` interface (render, initialize, dispose, getSvgElement)
- [x] Create `LayoutEngine` interface (calculateLayout, calculateMeasureWidth)
- [x] Create `ClickDetector` interface (findTarget, positionToPitch)
- [x] Create `ClickTarget`, `RenderedNote`, `StaveInfo`, `RowLayout` types
- [x] Create `RenderOptions`, `RenderResult`, `LayoutConfig` types
- [x] Create `RendererFactory` for dependency injection

### Phase R3: Layout Engine Extraction ✅ COMPLETE
**Goal:** Extract row/measure layout logic from ScoreView
**Risk:** Medium - touches rendering but doesn't change output
**Files:** New LayoutEngine, ScoreView imports it

- [x] Extract `groupMeasuresIntoRows` and `justifyRow` logic
- [x] Extract `getTrackStaveInfo`, `getTrackMeasures`, `getMaxMeasuresAcrossTracks`
- [x] Extract `calculateSystemHeight` function
- [x] Create `DefaultLayoutEngine` class implementing interface
- [x] ScoreView imports from rendering/LayoutEngine
- [x] Verify rendering unchanged (all tests pass)

### Phase R4: Click Detection Extraction
**Goal:** Extract hit-testing logic from ScoreView
**Risk:** Medium - touches interaction but doesn't change behavior
**Files:** New ClickDetector, ScoreView imports it

- [ ] Extract `findStaveAtPosition` logic
- [ ] Extract note/element click detection
- [ ] ScoreView uses new ClickDetector
- [ ] Verify click behavior unchanged

### Phase R5: VexFlow Renderer Extraction
**Goal:** Wrap VexFlow rendering in class implementing NotationRenderer
**Risk:** Medium-High - significant refactor but same output
**Files:** New VexFlowRenderer class, ScoreView becomes thin wrapper

- [ ] Create VexFlowRenderer class
- [ ] Move rendering logic from ScoreView
- [ ] ScoreView delegates to VexFlowRenderer
- [ ] Verify rendering unchanged

### Phase R6: Dynamics Engine
**Goal:** Consolidate velocity/dynamics logic
**Risk:** Medium - touches playback but doesn't change behavior
**Files:** New DynamicsEngine, useAudio/useCompositionActions use it

- [ ] Create DynamicsEngine with velocity calculation
- [ ] Move articulation effects to engine
- [ ] Move hairpin interpolation to engine
- [ ] Move track volume application to engine
- [ ] Verify playback unchanged

### Phase R7: Input Method Abstraction
**Goal:** Unified input events, abstract audio preview
**Risk:** Low-Medium - interface changes, same behavior
**Files:** Creative input components, new types

- [ ] Create `NoteInputEvent` type
- [ ] Update PianoKeyboard to use callback for audio
- [ ] Update HummingRecorder to emit unified events
- [ ] Update RhythmTapper to emit unified events
- [ ] Verify input behavior unchanged

### Phase R8: NotationEditor Decomposition
**Goal:** Split monolithic component into view + logic
**Risk:** Medium - large refactor but same behavior
**Files:** NotationEditor split into multiple files

- [ ] Extract useNotationEditor hook (logic)
- [ ] Create NotationEditorView (pure rendering)
- [ ] Reduce callback prop explosion
- [ ] Verify editor behavior unchanged

---

## Progress Log

### 2026-02-02

**Phase R1: Core Utilities Extraction - COMPLETE**

Commit: 0191279

Changes:
- Added `durationToBeats`, `durationToSeconds`, `beatsToSeconds` to duration.ts
- Created trackUtils.ts with track state utilities
- Updated MidiExporter to import from music-engine (removed duplicates)
- Fixed Fraction type annotations for NodeNext module resolution
- Consolidated duplicate `durationToSeconds` (removed from musicTheory.ts)
- Added 69 new test cases for duration utilities
- Added 178 lines of track utility tests

All tests passing (14 tasks, ~400 tests)

**Phase R2: Renderer Interface & Types - COMPLETE**

Commit: e5e374e

Changes:
- Created apps/web/src/types/renderer.ts with 264 lines of type definitions
- NotationRenderer interface enables alternative views
- LayoutEngine interface decouples layout calculation
- ClickDetector interface decouples hit testing
- RenderOptions, RenderResult for render configuration
- RendererFactory for dependency injection pattern

All tests passing (14 tasks)

**Phase R3: Layout Engine Extraction - COMPLETE**

Commit: 4b278c5

Changes:
- Created apps/web/src/rendering/LayoutEngine.ts with 200 lines
- Extracted 6 functions from ScoreView (groupMeasuresIntoRows, justifyRow, getTrackStaveInfo, getTrackMeasures, getMaxMeasuresAcrossTracks, calculateSystemHeight)
- Created DefaultLayoutEngine class implementing LayoutEngine interface
- ScoreView.tsx reduced by ~150 lines
- All tests passing (14 tasks)

---

## Testing Protocol

After each phase:
1. Run `pnpm test` - all tests must pass
2. Run `pnpm --filter web dev` - manual smoke test
3. Verify: notation renders, playback works, input works
4. Commit with descriptive message

## Rollback Plan

Each phase is committed separately. If issues found:
1. `git revert <commit>` to undo phase
2. Investigate issue
3. Fix and re-apply

---

## Files Reference

### Will Be Created
- `packages/music-engine/src/utils/midiConversion.ts`
- `packages/music-engine/src/utils/durationUtils.ts`
- `packages/types/src/renderer.ts`
- `apps/web/src/rendering/LayoutEngine.ts`
- `apps/web/src/rendering/ClickDetector.ts`
- `apps/web/src/rendering/VexFlowRenderer.ts`
- `packages/audio-bridge/src/DynamicsEngine.ts`

### Will Be Modified
- `apps/web/src/components/ScoreView.tsx`
- `apps/web/src/components/NotationEditor.tsx`
- `apps/web/src/hooks/useAudio.ts`
- `apps/web/src/hooks/useCompositionActions.ts`
- `apps/web/src/components/creative/PianoKeyboard.tsx`
- `packages/music-engine/src/store/compositionStore.ts`
