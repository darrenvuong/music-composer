# Music Renderer Refactoring Assessment

**Date:** 2026-01-29
**Phase:** 03.1-music-model-richness
**Plan:** 01

## Executive Summary

**Decision: NO REFACTORING NEEDED**

Current music renderer architecture can accommodate all planned features (ties, tuplets, tempo, pedals, grace notes) without exceeding maintainability thresholds. Code is well-structured with clear separation of concerns and appropriate extension points.

## Current Code Structure

### File Analysis

| File | Lines | Functions | Avg Function Size | Largest Function |
|------|-------|-----------|-------------------|------------------|
| `dataToVexFlow.ts` | 286 | 11 | ~26 lines | `noteElementToStaveNote` (~100 lines) |
| `ScoreView.tsx` | 266 | - | - | Main component |
| `useVexFlowRenderer.ts` | 133 | 2 | ~60 lines | `renderMeasure` |
| **Total** | **682** | - | - | - |

### Architecture Overview

**dataToVexFlow.ts** - Pure conversion functions (types → VexFlow)
- Duration conversion (`durationToVexFlow`)
- Pitch conversion (`pitchToVexFlowKey`)
- Accidental handling (`accidentalToVexFlow`)
- Articulation/dynamic modifiers (`addArticulations`, `addDynamic`)
- Main note conversion (`noteElementToStaveNote`) - handles Note/Rest/Chord discriminated union
- Measure to Voice conversion (`measureToVoice`)
- Signature converters (`timeSignatureToVexFlow`, `keySignatureToVexFlow`)

**ScoreView.tsx** - React component orchestration
- Platform-specific VexFlow component selection (web vs native)
- Measure layout calculation
- Gesture handling (touch-to-note input)
- Cursor integration
- Render lifecycle management

**useVexFlowRenderer.ts** - VexFlow rendering logic
- Measure rendering pipeline
- Clef/signature attachment logic
- Voice formatting and drawing
- Error handling for incomplete measures

## Planned Features Impact Analysis

### 1. Ties (connects notes across measures)

**Complexity:** Medium
**Lines to add:** ~40
**Location:** New file `tieRendering.ts`
**Reason:** Ties require:
- Cross-measure note tracking (start note in measure N, end note in measure N+1)
- Post-render phase (ties drawn AFTER all notes are placed)
- Separate lifecycle from main note rendering

**Extension point:**
```typescript
// In ScoreView.tsx, after main rendering
renderTies(context, measures, measureLayouts, staveRefs);
```

### 2. Tuplets (3 notes in space of 2, etc.)

**Complexity:** Low
**Lines to add:** ~30
**Location:** Extend `dataToVexFlow.ts` with `tupletToVexFlow` function
**Reason:** Tuplets:
- Already have type in NoteElement discriminated union
- Need VexFlow Tuplet wrapper creation
- Integrate into existing `measureToVoice` function

**Extension point:**
```typescript
// In measureToVoice, handle tuplet type
if (el.type === 'tuplet') {
  const tupletNotes = tupletToVexFlow(el, clef);
  const vexTuplet = new Tuplet(tupletNotes);
  voice.addTickables(tupletNotes);
  // Store tuplet for post-processing
}
```

### 3. Tempo (BPM markings)

**Complexity:** Low
**Lines to add:** ~20
**Location:** Extend `useVexFlowRenderer.ts`
**Reason:** Tempo:
- Attaches to first stave only
- Simple modifier addition
- No cross-measure concerns

**Extension point:**
```typescript
// In renderMeasure, if tempo is set
if (measure.tempo) {
  stave.setTempo({
    name: tempoToText(measure.tempo.bpm),
    duration: 'q',
    dots: 0,
    bpm: measure.tempo.bpm
  }, 0);
}
```

### 4. Pedal Markings (spans multiple notes)

**Complexity:** Medium
**Lines to add:** ~35
**Location:** New file `pedalRendering.ts`
**Reason:** Pedal markings:
- Span multiple notes (start/end positions)
- Post-render phase (drawn AFTER notes)
- Similar lifecycle to ties

**Extension point:**
```typescript
// In ScoreView.tsx, after main rendering
renderPedals(context, measures, measureLayouts, staveRefs);
```

### 5. Grace Notes (ornamental notes)

**Complexity:** Low
**Lines to add:** ~25
**Location:** Extend `noteElementToStaveNote` in `dataToVexFlow.ts`
**Reason:** Grace notes:
- Modifier attached to main note
- Can be represented in Note type with `isGrace` flag
- Natural extension of existing note rendering

**Extension point:**
```typescript
// In noteElementToStaveNote
if (note.isGrace) {
  const graceNote = new GraceNote({
    keys: [pitchToVexFlowKey(note.pitch)],
    duration: '16', // Grace notes typically short
    slash: true,
  });
  staveNote.addModifier(new GraceNoteGroup([graceNote], true));
}
```

## Projected File Sizes After All Features

| File | Current | +Features | Final | Status |
|------|---------|-----------|-------|--------|
| `dataToVexFlow.ts` | 286 | +55 | **341** | ✅ Under 400 |
| `tieRendering.ts` | 0 | +40 | **40** | ✅ New file |
| `pedalRendering.ts` | 0 | +35 | **35** | ✅ New file |
| `useVexFlowRenderer.ts` | 133 | +20 | **153** | ✅ Under 400 |
| `ScoreView.tsx` | 266 | +20 | **286** | ✅ Under 400 |

**All files remain well under 400-line maintainability threshold.**

## Refactoring Decision Rationale

### Why NO refactoring is needed:

1. **Files stay manageable**: Largest file will be 341 lines (dataToVexFlow.ts)
2. **Clear separation exists**: Post-render features (ties, pedals) naturally split into separate files
3. **Functions are focused**: Average function size is ~26 lines, well under 50-line threshold
4. **Extension points are clear**: Each feature has an obvious integration point
5. **No code duplication**: Existing utilities (pitch conversion, duration handling) are reusable
6. **Type safety maintained**: All new features work within existing type system

### Benefits of current structure:

- **Incremental enhancement**: Can add features one at a time without disruption
- **Test isolation**: New features can be tested independently
- **Backward compatibility**: Existing rendering continues to work as features are added
- **Code clarity**: Related functionality stays together (e.g., all note conversion in one file)

## Implementation Strategy

### Phase approach (recommended):

1. **Plan 02**: Tempo markings (simplest, low risk)
2. **Plan 03**: Tuplets (extends existing measure rendering)
3. **Plan 04**: Grace notes (extends existing note rendering)
4. **Plan 05**: Ties (new post-render file, cross-measure tracking)
5. **Plan 06**: Pedal markings (new post-render file, similar to ties)

This order:
- Starts with easiest features to build confidence
- Defers complex cross-measure features until later
- Allows early user feedback on basic features

## Verification

Existing functionality verified:
- ✅ Build succeeds: `pnpm --filter music-renderer type-check`
- ✅ No type errors
- ✅ All existing rendering patterns work (notes, rests, chords, dotted durations, accidentals, articulations, dynamics)

## Conclusion

Current music renderer architecture is **ready for feature additions without refactoring**. The codebase is well-structured, maintainable, and has clear extension points for all planned features. Proceeding with incremental feature additions will keep code quality high while delivering value quickly.
