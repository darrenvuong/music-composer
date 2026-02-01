# Architecture Refactoring Opportunities

*Analysis performed: 2026-02-02*
*Purpose: Prepare codebase for multiple input methods, view modes, and external instruments*

## Executive Summary

The codebase has **moderate modularity** but needs refactoring in key areas to support:
- Alternative notation views (piano roll, guitar tab, grid)
- Additional input methods (MIDI keyboard, external instruments)
- Swappable audio engines
- Easier testing and maintenance

**Priority Areas:**
1. **Rendering Layer** - VexFlow deeply embedded, no abstraction for alternative views
2. **Large Components** - NotationEditor (1,067 lines), ScoreView (1,000+ lines)
3. **Audio Coupling** - Playback logic scattered, no unified dynamics engine

---

## 1. Note Input Methods

### Current State
```
apps/web/src/components/creative/
├── CreativeInputPanel.tsx  ← Tab coordinator (good abstraction)
├── PianoKeyboard.tsx       ← Virtual piano
├── HummingRecorder.tsx     ← Voice input
└── RhythmTapper.tsx        ← Rhythm input

apps/web/src/hooks/
└── usePitchDetection.ts    ← Pitch detection logic
```

### Issues
| Problem | Location | Impact |
|---------|----------|--------|
| Audio preview hardcoded | PianoKeyboard.tsx:193 | Can't suppress/redirect audio |
| Pitch detection not swappable | usePitchDetection.ts | Can't use ML models or server-side |
| No unified input event type | Various | Each input method has different output |

### Recommended Abstractions

```typescript
// Unified input event
interface NoteInputEvent {
  pitch: Pitch;
  duration?: Duration;
  velocity?: number;
  confidence?: number;
  source: 'piano' | 'humming' | 'tapping' | 'midi' | 'external';
  timestamp: number;
}

// Swappable pitch detection
interface PitchDetectionStrategy {
  start(): Promise<void>;
  stop(): void;
  onPitch: (callback: (pitch: PitchResult) => void) => void;
}

// Audio preview as callback, not side effect
interface InputMethodProps {
  onNoteInput: (event: NoteInputEvent) => void;
  onAudioPreview?: (pitch: Pitch, duration: Duration) => void;
}
```

---

## 2. Rendering Layer (HIGH PRIORITY)

### Current State
- VexFlow APIs used directly throughout ScoreView.tsx
- No abstraction for alternative view types
- 1,000+ line render function mixing layout, rendering, click detection

### The Problem
```typescript
// Current: VexFlow everywhere
import { Renderer, Stave, Voice, Formatter, StaveTie... } from 'vexflow';

// To add piano roll view, would need to:
// 1. Duplicate all layout logic
// 2. Rewrite click detection
// 3. Handle all the same edge cases
```

### Recommended Abstraction

```typescript
// Renderer interface - implement once per view type
interface NotationRenderer {
  render(composition: Composition, container: HTMLElement, options: RenderOptions): void;
  getClickTarget(x: number, y: number): ClickTarget | null;
  getElementBounds(elementId: string): Bounds | null;
  dispose(): void;
}

// Implementations
class VexFlowRenderer implements NotationRenderer { ... }      // Classical notation
class PianoRollRenderer implements NotationRenderer { ... }    // DAW-style
class GuitarTabRenderer implements NotationRenderer { ... }    // Tab notation
class SimpleGridRenderer implements NotationRenderer { ... }   // Beginner-friendly

// Layout engine (shared across renderers)
interface LayoutEngine {
  calculateRows(composition: Composition, width: number): RowLayout[];
  getStavePositions(tracks: Track[], rowIndex: number): StavePosition[];
}
```

### Refactoring Steps
1. Extract `VexFlowRenderer` class from ScoreView
2. Create `LayoutEngine` from row grouping logic
3. Extract `ClickDetector` from click handling
4. ScoreView becomes thin coordinator

---

## 3. Audio/Playback Layer

### Current State
```
packages/audio-bridge/src/
├── notePlayer.ts           ← Platform abstraction
├── notePlayer.web.ts       ← Web implementation
├── instrumentLoader.ts     ← Soundfont loading
└── index.ts

apps/web/src/hooks/
├── useAudio.ts             ← Playback hook
└── useCompositionActions.ts ← Scheduling logic
```

### Issues
| Problem | Location | Impact |
|---------|----------|--------|
| Velocity logic scattered | useAudio.ts, useCompositionActions.ts | Hard to add new dynamics |
| MIDI conversion duplicated | useAudio.ts:101-106 | Should be shared utility |
| Store coupling in useAudio | useAudio.ts:134-140 | Can't use without composition store |
| No instrument strategy | instrumentLoader.ts | Hard to add new sound sources |

### Recommended Abstractions

```typescript
// Unified audio context
interface AudioEngine {
  playNote(note: ScheduledNote): void;
  playComposition(notes: ScheduledNote[], options: PlaybackOptions): Promise<void>;
  stop(): void;
  pause(): void;
  resume(): void;
  setInstrument(trackId: string, instrumentId: string): Promise<void>;
}

// Dynamics engine (consolidate velocity logic)
interface DynamicsEngine {
  calculateVelocity(note: Note, context: DynamicsContext): number;
  // Handles: base velocity, articulations, hairpins, track volume
}

// Instrument strategy (for different sound sources)
interface InstrumentProvider {
  load(instrumentId: string): Promise<Instrument>;
  canProvide(instrumentId: string): boolean;
}

class SoundfontProvider implements InstrumentProvider { ... }
class SamplerProvider implements InstrumentProvider { ... }
class MidiOutputProvider implements InstrumentProvider { ... }  // External synth
```

---

## 4. State Management

### Current State
- `compositionStore` - Composition data + undo/redo + persistence
- `editorStore` - Selection, duration, input mode
- Components access stores directly with many selectors

### Issues
| Problem | Location | Impact |
|---------|----------|--------|
| 30+ direct store accesses | NotationEditor.tsx:45-80 | Tight coupling |
| 5-level nesting for updates | compositionStore | Complex mutations |
| No command pattern | Various | Hard to batch/undo complex operations |

### Recommended Abstractions

```typescript
// Command pattern for complex operations
interface CompositionCommand {
  execute(): void;
  undo(): void;
  describe(): string;
}

class AddNoteCommand implements CompositionCommand { ... }
class TransposeSelectionCommand implements CompositionCommand { ... }
class PasteCommand implements CompositionCommand { ... }

// Query interface (read-only access)
interface CompositionQueries {
  getSelectedTrack(): Track | null;
  getSelectedElement(): MeasureElement | null;
  findElement(id: string): ElementWithPath | null;
  getActiveTracks(): Track[];
  getScheduledNotes(): ScheduledNote[];
}

// Simplified path-based updates
interface TrackPath {
  trackId: string;
  staveIndex: number;
  voiceIndex: number;
  measureIndex: number;
}

// Instead of: updateElement(trackId, partId, voiceId, measureId, elementId, updater)
// Use: updateElement(path: TrackPath, elementId: string, updater)
```

---

## 5. Component Decomposition (HIGH PRIORITY)

### Large Components to Split

| Component | Lines | Responsibilities | Split Into |
|-----------|-------|------------------|------------|
| NotationEditor.tsx | 1,067 | Everything | EditorView, EditorLogic, EditorToolbar |
| ScoreView.tsx | 1,000+ | Render, layout, clicks, tracks | Renderer, LayoutEngine, ClickDetector |
| EditingPanel.tsx | 18+ callbacks | All editing controls | Event-based with single handler |

### NotationEditor Decomposition

```typescript
// Current: Monolithic
function NotationEditor() {
  // 30+ hooks
  // 20+ handlers
  // 10+ effects
  return <div>...</div>;
}

// Proposed: Separated concerns
function NotationEditorView(props: EditorViewProps) {
  // Pure rendering, receives everything via props
}

function useNotationEditor(deps: EditorDependencies) {
  // All logic, returns props for view
  return { viewProps, handlers };
}

function NotationEditor() {
  const { viewProps, handlers } = useNotationEditor(deps);
  return <NotationEditorView {...viewProps} />;
}
```

### EditingPanel Event Pattern

```typescript
// Current: Callback explosion
interface EditingPanelProps {
  onDurationSelect: (d: Duration) => void;
  onRestModeToggle: () => void;
  onDottedToggle: () => void;
  onChordTypeSelect: (t: ChordType) => void;
  // ... 14 more callbacks
}

// Proposed: Single event handler
type EditingEvent =
  | { type: 'duration'; value: Duration }
  | { type: 'rest-mode'; value: boolean }
  | { type: 'dotted'; value: boolean }
  | { type: 'chord-type'; value: ChordType }
  | { type: 'articulation'; value: ArticulationType }
  | { type: 'dynamic'; value: Dynamic };

interface EditingPanelProps {
  state: EditorState;
  onEvent: (event: EditingEvent) => void;
}
```

---

## 6. Refactoring Roadmap

### Phase A: Core Abstractions (Before Phase 8)
| Task | Files | Enables |
|------|-------|---------|
| Create `NotationRenderer` interface | New file | Alternative views |
| Extract `VexFlowRenderer` class | From ScoreView | Clean separation |
| Create `LayoutEngine` | From ScoreView | Shared layout logic |
| Create `DynamicsEngine` | From useAudio, useCompositionActions | Unified velocity |

### Phase B: Component Decomposition (During Phase 8)
| Task | Files | Enables |
|------|-------|---------|
| Split NotationEditor | NotationEditor.tsx | Easier UX changes |
| Event-based EditingPanel | EditingPanel.tsx | Simpler prop interface |
| Extract ClickDetector | From ScoreView | Reusable hit testing |

### Phase C: Input & Audio (Phase 8+)
| Task | Files | Enables |
|------|-------|---------|
| Create `NoteInputEvent` type | New file | Unified input handling |
| Abstract audio preview | PianoKeyboard, etc. | Flexible audio routing |
| Create `InstrumentProvider` | New file | MIDI keyboard support |

---

## Quick Wins (Can Do Now)

1. **Extract pitch-to-MIDI utility** - Currently duplicated in useAudio.ts
   ```typescript
   // packages/music-engine/src/utils/midiConversion.ts
   export function pitchToMidi(pitch: Pitch): number { ... }
   export function midiToPitch(midi: number): Pitch { ... }
   ```

2. **Extract `getActiveTracks` to compositionStore**
   ```typescript
   // Currently in useAudio.ts, should be in store
   export const useActiveTracks = () => useCompositionStore(state =>
     getActiveTracks(state.composition?.tracks ?? [])
   );
   ```

3. **Create types for renderer abstraction** - Even before implementing
   ```typescript
   // packages/types/src/renderer.ts
   export interface NotationRenderer { ... }
   export interface RenderOptions { ... }
   export interface ClickTarget { ... }
   ```

---

## Files Reference

### High Coupling (Refactor Priority)
- `apps/web/src/components/NotationEditor.tsx` - 1,067 lines
- `apps/web/src/components/ScoreView.tsx` - 1,000+ lines
- `apps/web/src/hooks/useCompositionActions.ts` - 679 lines

### Well-Structured (Use as Examples)
- `packages/audio-bridge/src/instrumentLoader.ts` - Good singleton pattern
- `packages/music-engine/src/store/editorStore.ts` - Clean store structure
- `apps/web/src/components/creative/CreativeInputPanel.tsx` - Good facade pattern

---

*This document should be updated as refactoring progresses.*
