---
phase: 03-basic-notation-editing
plan: 06
subsystem: input
tags: [gesture-handler, touch-input, vexflow, stave-refs, pitch-mapping]
dependency-graph:
  requires: ["03-04", "03-05"]
  provides: ["useTouchToNote hook", "gesture-enabled ScoreView", "staveRefs Map pattern"]
  affects: ["03-07", "03-08"]
tech-stack:
  added: []
  patterns: ["staveRefs Map for multi-measure pitch lookup", "external cursor pattern", "worklet-based gesture handling"]
key-files:
  created:
    - packages/music-renderer/src/hooks/useTouchToNote.ts
  modified:
    - packages/music-renderer/src/hooks/index.ts
    - packages/music-renderer/src/components/ScoreView.tsx
decisions:
  - key: stave-refs-map
    choice: "Store ALL rendered staves in Map by measureIndex"
    rationale: "Allows pitch lookup for any tapped measure, not just cursor position"
  - key: external-cursor
    choice: "Cursor state/actions passed from parent, not managed internally"
    rationale: "Parent (NotationEditor) owns cursor and handles measure creation"
  - key: exclusive-gesture
    choice: "Use Gesture.Exclusive(tap, pan) for gesture composition"
    rationale: "Tap takes priority for quick input, pan for pitch preview/adjustment"
metrics:
  duration: 2min 27sec
  completed: 2026-01-27
---

# Phase 03 Plan 06: Touch-to-Note Gestures Summary

Touch gesture handling for tap-to-place note input on staff, converting Y coordinates to pitches using VexFlow stave references.

## Completed Tasks

| Task | Name | Commit | Key Changes |
|------|------|--------|-------------|
| 1 | Create useTouchToNote hook | 28c479c | useTouchToNote.ts, index.ts exports |
| 2 | Integrate gesture handling into ScoreView | 562447b | ScoreView.tsx with GestureDetector |

## Implementation Details

### useTouchToNote Hook

Created `packages/music-renderer/src/hooks/useTouchToNote.ts`:

- **Gesture handling:** Tap gesture for immediate note placement, Pan gesture for pitch preview during drag
- **Pitch calculation:** Uses `touchYToPitch` from pitchMapping with staveRefs lookup
- **staveRefs Map pattern:** Accepts `React.MutableRefObject<Map<number, Stave>>` for multi-measure support
- **Rest mode:** When `isRestMode=true`, places rests regardless of tap Y position
- **Fallback:** Exported `estimatePitchFromY` for stave-less pitch estimation

Key types:
```typescript
interface NotePlacementEvent {
  pitch: Pitch;
  measureIndex: number;
  beatPosition: Duration;
  isRest: boolean;
}
```

### ScoreView Integration

Updated `packages/music-renderer/src/components/ScoreView.tsx`:

- **GestureDetector:** Wraps content with gesture handling
- **staveRefs Map:** Creates and manages `Map<number, Stave>` tracking all rendered staves
- **External cursor:** Requires `cursor` and `cursorActions` props from parent
- **Auto-advance:** Calls `cursorActions.advanceCursor(selectedDuration)` after placement
- **Cursor rendering:** Includes `<Cursor>` component with proper positioning

New props:
- `selectedDuration: Duration` - Duration for new notes
- `isRestMode?: boolean` - Whether placing rests
- `inputDisabled?: boolean` - Disable input
- `cursor: CursorState` - External cursor state
- `cursorActions: CursorActions` - External cursor actions
- `onNotePlacement?: (event, duration) => void` - Note placement callback

## Architectural Decisions

### staveRefs Map Pattern

The hook uses a Map storing ALL rendered staves by measureIndex rather than a single stave reference. This allows:

1. **Tapping on any measure** to get accurate pitch from that measure's stave
2. **Correct coordinate transformation** even when tapping measures other than cursor position
3. **Clean render cycle** with `staveRefs.current.clear()` before each render

### External Cursor Pattern

ScoreView does NOT manage cursor internally. The parent component (NotationEditor):
- Owns cursor state via `useCursor` hook
- Handles `onNeedNewMeasure` callback for measure creation
- Passes `cursor` and `cursorActions` to ScoreView

This prevents ScoreView from needing store access and keeps measure creation logic centralized.

## Verification Results

- TypeScript compiles without errors (`pnpm type-check` passes)
- ScoreView wrapped in GestureDetector
- staveRefs Map contains all rendered staves (verified via grep)
- estimatePitchFromY exported for fallback testing
- Cursor advances after note placement via cursorActions

## Deviations from Plan

None - plan executed exactly as written.

## Files Summary

### Created
- `packages/music-renderer/src/hooks/useTouchToNote.ts` (266 lines)

### Modified
- `packages/music-renderer/src/hooks/index.ts` (+3 lines)
- `packages/music-renderer/src/components/ScoreView.tsx` (+60/-33 lines)

## Next Phase Readiness

**Ready for 03-07 (Duration Selector UI):**
- ScoreView accepts `selectedDuration` prop
- Note placement uses selected duration
- Cursor advances by selected duration

**Ready for 03-08 (NotationEditor Integration):**
- External cursor pattern established
- All props for editor integration defined
- onNotePlacement callback ready for store integration
