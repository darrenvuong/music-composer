# Phase 10: Core Features Expansion - Research

**Researched:** 2026-02-07
**Domain:** DAW-style features (drum sequencer, piano roll, arrangement view, stem export)
**Confidence:** MEDIUM (existing codebase well-understood; external library choices need validation)

## Summary

Phase 10 expands the music composer with professional production features. The research covers five major feature areas: drum beat editor (step sequencer), piano roll MIDI editor, song sections with arrangement view, stem export, and copy/paste functionality.

The existing codebase uses smplr for audio playback with a sophisticated lookahead scheduler in `notePlayer.web.ts`. The Composition data model supports tracks, measures, and elements but will need extension for sections/arrangement. The backend already has sfizz-based audio rendering for export.

Key architectural insight: The phase can largely be implemented by extending existing patterns rather than introducing new frameworks. The drum sequencer and piano roll are alternative views of the same composition data. Song sections introduce a new abstraction layer above tracks.

**Primary recommendation:** Build features incrementally with shared data model. Piano roll and drum grid are view components over existing Composition; sections extend Composition with a new arrangement layer. Use OfflineAudioContext for client-side stem export, with backend stem export as stretch goal.

## Standard Stack

The established libraries/tools for this domain:

### Core (Already in Project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| smplr | (current) | Audio playback/scheduling | Already integrated, handles multi-instrument |
| VexFlow | (current) | Notation rendering | Already used for staff notation |
| Zustand | (current) | State management | Already used for composition/editor stores |

### Supporting (To Add)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @midi-editor/react | latest | Piano roll component | If custom build too complex; provides undo/redo, selection |
| audiobuffer-to-wav | ^1.0.0 | AudioBuffer to WAV conversion | Client-side stem export |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| @midi-editor/react | Custom piano roll | More work but full control over data model integration |
| Client-side stem export | Backend stem export | Backend is slower but produces consistent quality |
| Tone.js for sequencer | smplr scheduler | Tone.js has Transport/Sequence but would be duplicating existing scheduler |

**Installation:**
```bash
# Only if using react-midi-editor
npm install @midi-editor/react

# For stem export
npm install audiobuffer-to-wav
```

## Architecture Patterns

### Recommended Project Structure Extension
```
packages/types/src/music/
  section.ts             # New: Section, Arrangement types
  drum.ts               # New: DrumPattern, DrumKit types

packages/music-engine/src/
  sections/             # New: Section manipulation utilities
  drums/                # New: Drum pattern utilities

apps/web/src/components/
  editors/
    DrumSequencer.tsx    # Step sequencer grid
    PianoRoll.tsx        # MIDI-style note editor
    ArrangementView.tsx  # Section/timeline view
```

### Pattern 1: Unified Composition Model with Multiple Views
**What:** Same Composition data renders to notation, piano roll, or drum grid based on track type/user preference
**When to use:** Always - maintains single source of truth
**Example:**
```typescript
// Track has viewMode that determines rendering
interface Track {
  // ...existing fields
  viewMode: 'notation' | 'piano-roll' | 'drum-grid';
}

// Components choose renderer based on viewMode
function TrackView({ track }: { track: Track }) {
  switch (track.viewMode) {
    case 'notation':
      return <ScoreView track={track} />;
    case 'piano-roll':
      return <PianoRoll track={track} />;
    case 'drum-grid':
      return <DrumSequencer track={track} />;
  }
}
```

### Pattern 2: Step Sequencer State Grid
**What:** 2D boolean grid [instruments x steps] with velocity
**When to use:** Drum sequencer UI and state management
**Example:**
```typescript
// Drum pattern data structure
interface DrumPattern {
  id: string;
  name: string;
  stepsPerBar: 8 | 16 | 32;
  barsPerPattern: number;
  // Grid: drumIndex -> step -> velocity (0 = off, 1-127 = hit velocity)
  grid: Map<string, Map<number, number>>;
  kitId: string;
}

// Convert to/from Composition elements for playback
function patternToNotes(pattern: DrumPattern, startBeat: number): Note[];
function notesToPattern(notes: Note[], drumKit: DrumKit): DrumPattern;
```

### Pattern 3: Section-Based Arrangement
**What:** Reusable sections referenced by arrangement timeline
**When to use:** Song sections, verse/chorus structure
**Example:**
```typescript
// Section is a named portion of music
interface Section {
  id: string;
  name: string;          // "Verse", "Chorus", etc.
  color: string;         // User-chosen color for UI
  startMeasure: number;  // Where content is defined
  lengthMeasures: number;
}

// Arrangement references sections at positions
interface ArrangementBlock {
  id: string;
  sectionId: string;     // Reference to Section
  position: number;      // Beat position in arrangement
  // Optional overrides
  transpose?: number;
}

interface Arrangement {
  blocks: ArrangementBlock[];
  loopStart?: number;
  loopEnd?: number;
}

// Extended Composition
interface Composition {
  // ...existing fields
  sections?: Section[];
  arrangement?: Arrangement;
}
```

### Pattern 4: Stem Export Pipeline
**What:** Render each track independently, then allow individual download
**When to use:** Stem export feature
**Example:**
```typescript
// Client-side approach using OfflineAudioContext
async function exportStems(
  composition: Composition,
  format: 'wav' | 'mp3'
): Promise<Map<string, Blob>> {
  const stems = new Map<string, Blob>();

  for (const track of composition.tracks) {
    // Create offline context for this track's duration
    const offlineCtx = new OfflineAudioContext(2, sampleRate * duration, sampleRate);

    // Render just this track
    const buffer = await renderTrackOffline(composition, track.id, offlineCtx);

    // Convert to WAV/MP3
    const blob = format === 'wav'
      ? audioBufferToWav(buffer)
      : await encodeToMp3(buffer);

    stems.set(track.id, blob);
  }

  return stems;
}
```

### Anti-Patterns to Avoid
- **Separate data models for views:** Don't create PianoRollNote vs NotationNote - use same Note type with view-specific rendering
- **Real-time tempo changes in sequencer:** Tempo should be fixed during pattern editing; tempo changes belong in arrangement
- **Deeply nested section references:** Sections reference content by measure range, don't copy/duplicate measure data

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| AudioBuffer to WAV | Custom binary encoder | audiobuffer-to-wav | WAV format has edge cases (padding, header fields) |
| Piano roll selection box | Custom rectangle math | Browser Selection API or existing lib | Multi-select, shift-click, rubber band all tricky |
| Keyboard shortcut handling | Custom keydown listeners | Existing pattern in codebase | Already have keyboard handling in NotationEditor |
| Audio scheduling | New scheduler | Existing smplr lookahead scheduler | Already handles timing precisely |
| Undo/redo for new views | Separate undo stacks | Zundo (already in use) | Single history across all views |

**Key insight:** Most of Phase 10 is UI work over existing data. The audio playback, state management, and export infrastructure already exist.

## Common Pitfalls

### Pitfall 1: Piano Roll Note Drag Performance
**What goes wrong:** Dragging notes causes constant re-renders, janky UI
**Why it happens:** State updates on every mouse move position
**How to avoid:** Use local component state during drag, only update global store on mouse up. Use CSS transforms for visual position during drag.
**Warning signs:** Console shows dozens of state updates per second during drag

### Pitfall 2: Step Sequencer Timing Drift
**What goes wrong:** Playback of step patterns drifts out of sync with metronome
**Why it happens:** Using setInterval/setTimeout instead of audio scheduler
**How to avoid:** Convert drum pattern to scheduled notes and use existing lookahead scheduler
**Warning signs:** Metronome clicks don't align with drum hits, especially after playing for 30+ seconds

### Pitfall 3: Section Edit Propagation
**What goes wrong:** User changes notes in a section, expects all uses to update, but they don't (or vice versa - user wants to change just one instance)
**Why it happens:** Unclear whether sections store content or reference it
**How to avoid:** Clear mental model: Sections define content at specific measures. ArrangementBlocks reference sections. Edit the section definition to change all instances. For one-off changes, create a new section variant.
**Warning signs:** User confusion about why changes propagate/don't propagate

### Pitfall 4: Stem Export Memory Issues
**What goes wrong:** Browser crashes or runs out of memory when exporting many tracks
**Why it happens:** OfflineAudioContext creates full audio buffers in memory for each track
**How to avoid:** Export one track at a time, dispose buffers after encoding. For large compositions, offer backend export option.
**Warning signs:** Memory usage spikes above 2GB during export

### Pitfall 5: Drum Kit Switching Latency
**What goes wrong:** Changing drum kit causes long loading pause
**Why it happens:** Each drum sound is a separate sample that needs loading
**How to avoid:** Preload popular kits on app start. Use loading indicator and prevent playback until loaded. Cache loaded kits.
**Warning signs:** UI freezes or no sound after kit change

## Code Examples

Verified patterns from existing codebase:

### Extending Composition Store for Sections
```typescript
// packages/music-engine/src/store/compositionStore.ts
// Add to existing store actions

interface CompositionState {
  // ...existing state
  sections: Section[];
  arrangement: Arrangement;
}

interface CompositionActions {
  // ...existing actions

  // Section management
  addSection: (name: string, startMeasure: number, length: number) => string;
  updateSection: (id: string, updates: Partial<Section>) => void;
  deleteSection: (id: string) => void;

  // Arrangement management
  addArrangementBlock: (sectionId: string, position: number) => string;
  moveArrangementBlock: (id: string, newPosition: number) => void;
  deleteArrangementBlock: (id: string) => void;
}
```

### Drum Pattern to Scheduled Notes
```typescript
// packages/music-engine/src/drums/patternToNotes.ts
import type { Note, DrumPattern, DrumKit, ScheduledNote } from 'types';

export function drumPatternToScheduledNotes(
  pattern: DrumPattern,
  kit: DrumKit,
  startBeat: number,
  tempo: number
): ScheduledNote[] {
  const notes: ScheduledNote[] = [];
  const stepDuration = (60 / tempo) * (4 / pattern.stepsPerBar);

  pattern.grid.forEach((steps, drumId) => {
    const drumDef = kit.drums.find(d => d.id === drumId);
    if (!drumDef) return;

    steps.forEach((velocity, stepIndex) => {
      if (velocity === 0) return;

      notes.push({
        id: `${pattern.id}-${drumId}-${stepIndex}`,
        pitch: drumDef.pitch,
        startTime: startBeat + (stepIndex * stepDuration),
        duration: { numerator: 1, denominator: pattern.stepsPerBar },
        velocity,
      });
    });
  });

  return notes.sort((a, b) => a.startTime - b.startTime);
}
```

### View Toggle for Track
```typescript
// apps/web/src/components/TrackViewToggle.tsx
interface TrackViewToggleProps {
  trackId: string;
  currentView: 'notation' | 'piano-roll' | 'drum-grid';
  instrumentType: InstrumentFamily;
}

export function TrackViewToggle({ trackId, currentView, instrumentType }: TrackViewToggleProps) {
  const setTrackView = useCompositionStore(s => s.setTrackView);

  // Show relevant options based on instrument
  const options = instrumentType === 'percussion'
    ? ['drum-grid', 'notation']
    : ['notation', 'piano-roll'];

  return (
    <div className="track-view-toggle">
      {options.map(view => (
        <button
          key={view}
          className={currentView === view ? 'active' : ''}
          onClick={() => setTrackView(trackId, view)}
        >
          {view === 'notation' ? 'Staff' : view === 'piano-roll' ? 'Piano' : 'Grid'}
        </button>
      ))}
    </div>
  );
}
```

### Clipboard for Copy/Paste
```typescript
// packages/music-engine/src/clipboard/clipboardUtils.ts
import type { MeasureElement, Measure } from 'types';

interface ClipboardData {
  type: 'elements' | 'measures' | 'section';
  elements?: MeasureElement[];
  measures?: Measure[];
  sectionId?: string;
  sourceTrackId: string;
}

// Store in browser clipboard as JSON
export async function copyToClipboard(data: ClipboardData): Promise<void> {
  const json = JSON.stringify(data);
  await navigator.clipboard.writeText(json);
}

export async function pasteFromClipboard(): Promise<ClipboardData | null> {
  try {
    const text = await navigator.clipboard.readText();
    return JSON.parse(text) as ClipboardData;
  } catch {
    return null;
  }
}

// Paste with offset (when pasting to different position)
export function offsetElements(
  elements: MeasureElement[],
  beatOffset: number
): MeasureElement[] {
  return elements.map(el => ({
    ...el,
    id: crypto.randomUUID(), // New ID for pasted element
    // Adjust timing if elements have beat positions
  }));
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Real-time scheduler only | Lookahead scheduling | 2024 | Already implemented in notePlayer.web.ts |
| Separate audio libs | smplr unified | Current | Single library for all instruments |
| Server-only export | Client-side + Server | 2025-2026 | OfflineAudioContext for client stems |

**Deprecated/outdated:**
- Tone.js Transport for this app: Would duplicate existing scheduling logic
- Web MIDI output for playback: Not needed (using sample-based playback)

## Open Questions

Things that couldn't be fully resolved:

1. **@midi-editor/react integration depth**
   - What we know: Library exists, has undo/redo, selection features
   - What's unclear: Note data structure compatibility with our Composition model
   - Recommendation: Start with custom piano roll using existing data model; evaluate library if velocity/automation lanes become complex

2. **Drum kit sample loading strategy**
   - What we know: Need acoustic and electronic kits per CONTEXT.md decisions
   - What's unclear: Which soundfont sources for drum samples (VCSL doesn't have drums)
   - Recommendation: Use existing GM soundfont drum programs (programs 26-127), may need to source better kit samples

3. **Section boundary editing behavior**
   - What we know: User can edit notes within sections
   - What's unclear: What happens when user tries to add notes past section boundary
   - Recommendation: Per Claude's discretion in CONTEXT.md - allow notes to extend section automatically with confirmation

4. **Real-time collaboration architecture (deferred)**
   - What we know: Yjs is industry standard for CRDT-based collaboration
   - What's unclear: How to adapt Composition model for CRDT
   - Recommendation: Deferred per user decision - will research in separate phase

## Sources

### Primary (HIGH confidence)
- Existing codebase analysis: `notePlayer.web.ts`, `compositionStore.ts`, `exportService.ts`
- MDN OfflineAudioContext documentation - https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext

### Secondary (MEDIUM confidence)
- Tone.js documentation for Transport/Sequence patterns - https://tonejs.github.io/
- @midi-editor/react GitHub README - https://github.com/chanyatfu/react-midi-editor
- BeatCraftery (TR-808 React/TypeScript drum machine) - https://github.com/jeco123/beatcraftery
- Notation Composer copy/paste documentation - https://www.notation.com/ComposerDocs26/copy_cut_and_paste.htm

### Tertiary (LOW confidence)
- Music data structures academic paper (hierarchical models) - https://www.tandfonline.com/doi/full/10.1080/09298215.2024.2412598
- Yjs CRDT documentation (for deferred collaboration feature) - https://docs.yjs.dev/

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Using existing codebase patterns, minimal new dependencies
- Architecture: MEDIUM - Patterns derived from existing code and standard DAW architecture
- Pitfalls: MEDIUM - Based on common web audio issues, needs validation during implementation

**Research date:** 2026-02-07
**Valid until:** 2026-03-07 (30 days - stable domain, existing infrastructure)
