# Phase 7.5: Coupling Analysis

**Analyzed:** 2026-02-02
**Goal:** Extract music theory logic from components to enable swappable UX layer

---

## Executive Summary

| Area | Coupling Rating | Issue |
|------|-----------------|-------|
| UX ↔ Music Model | **TIGHT** | 130+ lines of music theory in components |
| UX ↔ Rendering | MODERATE | VexFlow directly instantiated in ScoreView |
| UX ↔ Playback | LOOSE | Good abstraction through useAudio/audio-bridge |
| UX ↔ Audio Processing | LOOSE | Excellent separation in creative-input package |

**Main Problem:** Music theory calculations are scattered across React components instead of centralized in `music-engine`.

---

## Business Logic in Components (Must Extract)

### 1. Beat Position Calculation
**File:** `components/NotationEditor.tsx:471-517` (45 lines)
**What:** Calculates which beat a selected element is on

```typescript
// CURRENT: In component
const getSelectedElementBeat = useCallback((): number | null => {
  const beatsPerMeasure = composition.timeSignature.numerator;
  let currentBeat = 0;

  for (const measure of measures) {
    for (const element of measure.elements) {
      // ... complex beat tracking with tuplet handling
      const writtenDuration = te.duration.numerator / te.duration.denominator * beatsPerMeasure;
      const actualDuration = writtenDuration * (tuplet.ratio.normal / tuplet.ratio.actual);
      tupletBeatOffset += actualDuration;
    }
  }
  return currentBeat;
}, [selectedElementId, composition]);
```

**Extract to:** `music-engine/src/utilities/beatCalculation.ts`

```typescript
// AFTER: In music-engine
export function getElementBeatPosition(
  composition: Composition,
  elementId: string
): number | null {
  // Same logic, but testable without React
  // Reusable in mobile, CLI tools
}

// In component - clean and simple
const beat = getElementBeatPosition(composition, selectedElementId);
```

---

### 2. Pitch-to-Semitone Conversion
**File:** `components/creative/HummingReview.tsx:27-86` (60 lines)
**What:** Converts between pitch objects and semitone numbers for editing

```typescript
// CURRENT: Duplicated in component
const PITCH_STEPS: Pitch['step'][] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMITONES_FROM_C = [0, 2, 4, 5, 7, 9, 11];

function pitchToSemitone(pitch: Pitch): number {
  const stepIndex = PITCH_STEPS.indexOf(pitch.step);
  const baseSemitone = SEMITONES_FROM_C[stepIndex];
  return pitch.octave * 12 + baseSemitone + (pitch.alter ?? 0);
}

function semitoneToPitch(semitone: number): Pitch {
  // 40 lines of conversion logic
}
```

**Problem:** This logic already exists in `music-engine/src/pitchUtils.ts`!

**Fix:** Use existing exports from music-engine:
```typescript
import { pitchToMidi, midiToPitch, shiftPitchBySemitones } from 'music-engine';
```

---

### 3. Duration Quantization
**File:** `components/creative/HummingReview.tsx:166-182` (16 lines)
**What:** Converts milliseconds to musical durations

```typescript
// CURRENT: In component
const handleAccept = useCallback(() => {
  const msPerBeat = 60000 / bpm;

  const noteElements = editedNotes.map(note => {
    const beatsValue = note.durationMs / msPerBeat;
    const quantizedDuration = quantizeDuration(beatsValue);
    const duration = beatsValue > 0.1 ? quantizedDuration : defaultDuration;

    return createNote(note.pitch, duration);
  });
}, [editedNotes, bpm, defaultDuration]);
```

**Extract to:** `music-engine/src/utilities/durationUtils.ts`

```typescript
// AFTER: In music-engine
export function msToDuration(
  ms: number,
  bpm: number,
  options?: { quantize?: boolean; threshold?: number }
): Duration {
  const msPerBeat = 60000 / bpm;
  const beats = ms / msPerBeat;
  if (options?.quantize) {
    return quantizeDuration(beats);
  }
  return beatsToDuration(beats);
}

export function durationToMs(duration: Duration, bpm: number): number {
  const beats = duration.numerator / duration.denominator;
  return beats * (60000 / bpm);
}
```

---

### 4. Measure Construction from Elements
**File:** `components/NotationEditor.tsx:625-659` (35 lines)
**What:** Packs elements into measures respecting time signature

```typescript
// CURRENT: In component
const beatsPerMeasure = song.timeSignature.numerator / song.timeSignature.denominator;
const measures: Measure[] = [];
let currentMeasure: Measure = createMeasure(1);
let currentDuration = 0;

song.elements.forEach((item) => {
  const elementDuration = getElementDuration(item);

  if (currentDuration + elementDuration > beatsPerMeasure + 0.001) {
    measures.push(currentMeasure);
    currentMeasure = createMeasure(measures.length + 1);
    currentDuration = 0;
  }
  // ... add element to measure
});
```

**Extract to:** `music-engine/src/utilities/measureConstruction.ts`

```typescript
// AFTER: In music-engine
export function createMeasuresFromElements(
  elements: NoteElement[],
  timeSignature: TimeSignature
): Measure[] {
  // Validated measure packing logic
  // Handles overflow, tuplets, ties
}

export function validateMeasureFill(
  elements: NoteElement[],
  timeSignature: TimeSignature
): { valid: boolean; fillPercent: number; overflow: Duration | null }
```

---

## Store Coupling (Moderate Issue)

### Problem: 30+ State Selectors in NotationEditor

```typescript
// components/NotationEditor.tsx:41-80
// 5 composition store selectors
const setComposition = useCompositionStore((state) => state.setComposition);
const updateTimeSignature = useCompositionStore((state) => state.updateTimeSignature);
const updateKeySignature = useCompositionStore((state) => state.updateKeySignature);
const updateTempo = useCompositionStore((state) => state.updateTempo);
const addHairpinEvent = useCompositionStore((state) => state.addHairpinEvent);

// 11 editor store selectors
const selectedDuration = useEditorStore((state) => state.selectedDuration);
const setSelectedDuration = useEditorStore((state) => state.setSelectedDuration);
const isRestMode = useEditorStore((state) => state.isRestMode);
const setIsRestMode = useEditorStore((state) => state.setIsRestMode);
// ... 7 more
```

**Result:** EditingPanel receives 25+ props:

```typescript
<EditingPanel
  isOpen={showEditingPanel}
  selectedDuration={selectedDuration}
  onDurationSelect={setSelectedDuration}
  isRestMode={isRestMode}
  onRestModeToggle={() => setIsRestMode(!isRestMode)}
  isDotted={isDotted}
  onDottedToggle={() => setIsDotted(!isDotted)}
  // ... 20+ more props
/>
```

### Solution: Store Facade

```typescript
// hooks/useNotationEditor.ts
export function useNotationEditor() {
  // Encapsulate all store access
  const composition = useCompositionStore(selectComposition);
  const editorState = useEditorStore(selectEditorState);

  return {
    // Grouped state
    composition,
    editor: editorState,

    // Actions
    actions: {
      setDuration: (d: Duration) => { /* ... */ },
      toggleRestMode: () => { /* ... */ },
      addNote: (pitch: Pitch) => { /* ... */ },
    },

    // Derived state
    canUndo: useCanUndo(),
    canRedo: useCanRedo(),
    selectedElement: useSelectedElement(),
  };
}

// In component - much cleaner
const { composition, editor, actions } = useNotationEditor();
```

---

## Type Dependencies (Good)

Components correctly import from centralized packages:

```typescript
// From 'types' package
import { Duration, Pitch, Measure, NoteElement, ArticulationType } from 'types';

// From 'music-engine' package
import { createNote, createMeasure, applyDot } from 'music-engine';

// From 'audio-bridge' package
import { playNote, initAudio } from 'audio-bridge';
```

**Rating:** LOOSE - Well-defined types, clean interfaces

---

## Rendering Separation (Moderate)

### Good: Rendering Modules Extracted

```
apps/web/src/rendering/
├── VexFlowRenderer.ts    # Note/measure rendering
├── LayoutEngine.ts       # Row/system layout
├── ClickDetector.ts      # Hit testing
├── vexflowHelpers.ts     # Utilities
└── index.ts              # Exports
```

### Issue: VexFlow Instantiated in ScoreView

```typescript
// components/ScoreView.tsx:69-99
const renderer = new Renderer(containerRef.current, Renderer.Backends.SVG);
renderer.resize(width, height);
const context = renderer.getContext();
```

**To swap renderers:**
1. Create `RendererFactory` in rendering module
2. Move `new Renderer()` out of component
3. ScoreView receives `context` as prop or from hook

---

## Refactoring Roadmap

### Wave 1: Extract Pure Functions (No Component Changes)
1. Create `music-engine/src/utilities/beatCalculation.ts`
2. Create `music-engine/src/utilities/durationUtils.ts`
3. Create `music-engine/src/utilities/measureConstruction.ts`
4. Export `pitchToSemitone`, `semitoneToPitch` from pitchUtils

### Wave 2: Update Component Imports
1. HummingReview → use music-engine pitch functions
2. NotationEditor → use `getElementBeatPosition()`
3. NotationEditor → use `createMeasuresFromElements()`
4. Delete duplicate logic from components

### Wave 3: Create Store Facade
1. Create `useNotationEditor` hook
2. Migrate NotationEditor to use facade
3. Reduce EditingPanel props to facade interface
4. Test that behavior unchanged

---

## Success Metrics

After Phase 7.5:

| Metric | Before | After |
|--------|--------|-------|
| Lines of music theory in components | 130+ | 0 |
| Props passed to EditingPanel | 25+ | ~5 (via facade) |
| Pitch math in HummingReview | 60 lines | 0 (imports from music-engine) |
| Beat calculation reusable in mobile | No | Yes |
| Store access in NotationEditor | 16 selectors | 1 hook |

---

## Swappability After Refactor

| What to Swap | Effort Before | Effort After |
|--------------|---------------|--------------|
| React → React Native | HIGH (duplicate logic) | LOW (shared logic) |
| VexFlow → Ossia.js | HIGH | MEDIUM |
| Zustand → Redux | VERY HIGH | MEDIUM (facade hides store) |
| Add CLI composer | IMPOSSIBLE | EASY (pure functions) |
