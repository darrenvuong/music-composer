# Phase 3: Basic Notation Editing - Research

**Researched:** 2026-01-27
**Domain:** VexFlow rendering, touch/gesture interaction, note input UI patterns
**Confidence:** MEDIUM-HIGH

## Summary

This phase implements basic notation editing: users tap/click to add notes on a staff, select durations via toolbar, set time/key signatures, and see real-time VexFlow rendering. The research identifies VexFlow 5.x as the rendering library (already decided in project scope), with `vexflow-react-native-svg` as the integration layer for React Native. Touch interactions use React Native Gesture Handler for pan/tap gestures, with Y-coordinate-to-pitch mapping via VexFlow's `stave.getLineForY()` method.

The core architecture pattern involves: (1) a VexFlow rendering component that converts the Phase 2 data model (Composition/Measure/NoteElement) to VexFlow objects, (2) a gesture layer that captures taps and converts screen coordinates to staff line positions, (3) a cursor system tracking the current insertion beat position that auto-advances after note placement, and (4) a toolbar component for duration selection and note/rest toggle.

VexFlow does not provide automatic line breaks or measure layout - the application must calculate measure widths, determine how many fit per line, and position staves manually. The SVG rendering backend is recommended for interactivity (touch events on rendered elements).

**Primary recommendation:** Use `vexflow-react-native-svg` v1.0.3 for native SVG rendering, implement Y-to-pitch mapping using VexFlow's stave coordinate methods, and build a cursor state machine that tracks beat position and auto-advances.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| vexflow | 5.0.0 | Music notation rendering | Industry standard for web/JS music notation, SVG/Canvas output, TypeScript, actively maintained |
| vexflow-react-native-svg | 1.0.3 | React Native SVG context for VexFlow | Native integration with react-native-svg, provides ReactNativeSVGContext, element registry for interactivity |
| react-native-svg | latest | SVG rendering in React Native | Software Mansion maintained, Expo compatible, touch event support |
| react-native-gesture-handler | latest | Native gesture handling | Software Mansion maintained, Expo compatible, pan/tap gestures on UI thread |
| react-native-reanimated | 3.x | Smooth animations | For cursor animations, selection highlights, smooth measure scrolling |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| expo-font | latest | Font loading | Load Bravura/Academico music fonts for VexFlow |
| @shopify/flash-list | latest | Virtualized list | If rendering many measures, use for staff line virtualization |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| vexflow-react-native-svg | react-native-webview + VexFlow | WebView adds communication overhead, harder to get precise touch coordinates |
| react-native-gesture-handler | PanResponder | PanResponder runs on JS thread, causes jank during rendering |
| Native SVG rendering | Canvas via react-native-skia | Skia is faster for complex animations but SVG is simpler for hit testing |

**Installation:**
```bash
pnpm add vexflow vexflow-react-native-svg react-native-svg react-native-gesture-handler react-native-reanimated
pnpm add -D @types/react-native-svg
```

**Font Setup (Expo):**
```json
{
  "expo": {
    "plugins": [
      ["expo-font", {
        "fonts": ["./assets/fonts/Bravura.otf", "./assets/fonts/Academico.otf"]
      }]
    ]
  }
}
```

## Architecture Patterns

### Recommended Project Structure
```
packages/music-renderer/
  src/
    components/
      ScoreView.tsx          # Main VexFlow rendering component
      StaffLine.tsx          # Single line of staves (multiple measures)
      MeasureView.tsx        # Single measure rendering
      Cursor.tsx             # Insertion point indicator
      SelectionOverlay.tsx   # Multi-select highlight
    hooks/
      useVexFlowRenderer.ts  # VexFlow context setup
      useStaffLayout.ts      # Calculate measures per line
      useTouchToNote.ts      # Y-coordinate to pitch conversion
      useCursor.ts           # Cursor position state machine
    utils/
      dataToVexFlow.ts       # Convert Composition model to VexFlow objects
      pitchMapping.ts        # Staff line <-> pitch conversion
      measureLayout.ts       # Calculate measure widths and line breaks

apps/mobile/
  components/
    NotationEditor/
      NotationEditor.tsx     # Main editor screen
      Toolbar.tsx            # Duration picker, note/rest toggle
      DurationPicker.tsx     # Duration button group
      SignaturePicker.tsx    # Time/key signature modal
```

### Pattern 1: Data Model to VexFlow Conversion
**What:** Transform the Phase 2 Composition data model into VexFlow rendering objects
**When to use:** Every render cycle when composition state changes
**Example:**
```typescript
// Source: VexFlow documentation patterns
import { Stave, StaveNote, Voice, Formatter } from 'vexflow';
import type { Measure, NoteElement, Note, Rest } from 'types';

function noteElementToStaveNote(element: NoteElement, clef: string): StaveNote {
  switch (element.type) {
    case 'note': {
      const note = element as Note;
      // VexFlow key format: "C/4" for C in octave 4
      const key = `${note.pitch.step}${note.pitch.alter === 1 ? '#' : note.pitch.alter === -1 ? 'b' : ''}/${note.pitch.octave}`;
      // VexFlow duration format: "q" for quarter, "8" for eighth, etc.
      const duration = durationToVexFlow(element.duration);
      return new StaveNote({
        keys: [key],
        duration,
        clef,
      });
    }
    case 'rest': {
      const duration = durationToVexFlow(element.duration);
      return new StaveNote({
        keys: ['b/4'], // Rest position
        duration: duration + 'r', // 'r' suffix for rest
        clef,
      });
    }
    case 'chord': {
      // Multiple keys for chord
      const keys = element.notes.map(n =>
        `${n.pitch.step}${n.pitch.alter === 1 ? '#' : n.pitch.alter === -1 ? 'b' : ''}/${n.pitch.octave}`
      );
      return new StaveNote({
        keys,
        duration: durationToVexFlow(element.duration),
        clef,
      });
    }
  }
}

function durationToVexFlow(duration: Duration): string {
  // Convert fraction to VexFlow duration string
  const { numerator, denominator } = duration;
  // Map common durations
  if (numerator === 1) {
    if (denominator === 1) return 'w';  // whole
    if (denominator === 2) return 'h';  // half
    if (denominator === 4) return 'q';  // quarter
    if (denominator === 8) return '8';  // eighth
    if (denominator === 16) return '16'; // sixteenth
  }
  if (numerator === 3 && denominator === 8) return 'qd'; // dotted quarter
  // Add more mappings as needed
  return 'q'; // default to quarter
}
```

### Pattern 2: Y-Coordinate to Pitch Mapping
**What:** Convert touch Y coordinates to staff line numbers and pitches
**When to use:** When user taps/clicks on staff to place a note
**Example:**
```typescript
// Source: VexFlow stave.js documentation
import { Stave } from 'vexflow';
import type { Pitch } from 'types';

interface StaffTouchResult {
  line: number;      // Staff line (0 = top line in treble, negative = ledger above)
  pitch: Pitch;      // Converted pitch
  snapY: number;     // Y coordinate snapped to nearest line/space
}

function touchYToPitch(
  touchY: number,
  stave: Stave,
  clef: 'treble' | 'bass'
): StaffTouchResult {
  // Get line number from Y coordinate
  // VexFlow's getLineForY converts Y to line number
  const rawLine = stave.getLineForY(touchY);

  // Snap to nearest line or space (0.5 increments)
  const line = Math.round(rawLine * 2) / 2;

  // Convert line to pitch based on clef
  const pitch = lineToPitch(line, clef);

  // Calculate snapped Y for visual feedback
  const snapY = stave.getYForLine(line);

  return { line, pitch, snapY };
}

function lineToPitch(line: number, clef: 'treble' | 'bass'): Pitch {
  // Treble clef: line 0 = E5, line 4 = F4 (bottom line)
  // Each line/space is one diatonic step
  const trebleBase = { step: 'E' as const, octave: 5 };
  const bassBase = { step: 'G' as const, octave: 3 };

  const base = clef === 'treble' ? trebleBase : bassBase;
  const steps: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

  // Calculate offset from base (line 0)
  // line 0 = base, line 0.5 = one step down, line 1 = two steps down, etc.
  const offset = Math.round(line * 2); // Convert to half-steps

  const baseIndex = steps.indexOf(base.step);
  let newIndex = baseIndex - offset;
  let octaveAdjust = 0;

  while (newIndex < 0) {
    newIndex += 7;
    octaveAdjust--;
  }
  while (newIndex >= 7) {
    newIndex -= 7;
    octaveAdjust++;
  }

  return {
    step: steps[newIndex],
    octave: base.octave + octaveAdjust,
  };
}
```

### Pattern 3: Cursor State Machine
**What:** Track insertion position and auto-advance after note placement
**When to use:** Managing where new notes will be inserted
**Example:**
```typescript
// Cursor state for note input
interface CursorState {
  measureIndex: number;   // Which measure cursor is in
  beatPosition: Fraction; // Position within measure (e.g., 0/4, 1/4, 2/4)
  isVisible: boolean;
}

interface CursorActions {
  advanceCursor: (duration: Duration) => void;
  setCursorPosition: (measureIndex: number, beatPosition: Fraction) => void;
  jumpToMeasure: (measureIndex: number) => void;
}

function useCursor(
  composition: Composition,
  timeSignature: TimeSignature
): [CursorState, CursorActions] {
  const [cursor, setCursor] = useState<CursorState>({
    measureIndex: 0,
    beatPosition: { numerator: 0, denominator: 1 },
    isVisible: true,
  });

  const advanceCursor = useCallback((duration: Duration) => {
    const measureDuration = new Fraction(
      timeSignature.numerator,
      timeSignature.denominator
    );

    const currentBeat = new Fraction(
      cursor.beatPosition.numerator,
      cursor.beatPosition.denominator
    );
    const noteDuration = new Fraction(duration.numerator, duration.denominator);
    const newBeat = currentBeat.add(noteDuration);

    // Check if we've exceeded measure duration
    if (newBeat.compare(measureDuration) >= 0) {
      // Move to next measure
      const overflow = newBeat.sub(measureDuration);
      setCursor({
        ...cursor,
        measureIndex: cursor.measureIndex + 1,
        beatPosition: { numerator: overflow.n, denominator: overflow.d },
      });
    } else {
      setCursor({
        ...cursor,
        beatPosition: { numerator: newBeat.n, denominator: newBeat.d },
      });
    }
  }, [cursor, timeSignature]);

  return [cursor, { advanceCursor, setCursorPosition, jumpToMeasure }];
}
```

### Pattern 4: Multi-Measure Layout Calculation
**What:** Determine how many measures fit per staff line and position them
**When to use:** Rendering score with automatic line wrapping
**Example:**
```typescript
// Source: Application-level layout (VexFlow doesn't auto-wrap)
interface MeasureLayout {
  measureIndex: number;
  x: number;
  y: number;
  width: number;
  lineIndex: number;
}

interface StaffLayoutConfig {
  viewportWidth: number;
  leftMargin: number;
  rightMargin: number;
  lineSpacing: number;    // Vertical space between staff lines
  minMeasureWidth: number;
  maxMeasureWidth: number;
}

function calculateStaffLayout(
  measures: Measure[],
  config: StaffLayoutConfig
): MeasureLayout[] {
  const availableWidth = config.viewportWidth - config.leftMargin - config.rightMargin;
  const layouts: MeasureLayout[] = [];

  let currentX = config.leftMargin;
  let currentLine = 0;
  let currentY = 0;

  for (let i = 0; i < measures.length; i++) {
    // Calculate measure width based on content
    // More complex rhythms = wider measures
    const measureWidth = calculateMeasureWidth(measures[i], config);

    // Check if measure fits on current line
    if (currentX + measureWidth > config.viewportWidth - config.rightMargin) {
      // Wrap to new line
      currentLine++;
      currentX = config.leftMargin;
      currentY += config.lineSpacing;
    }

    layouts.push({
      measureIndex: i,
      x: currentX,
      y: currentY,
      width: measureWidth,
      lineIndex: currentLine,
    });

    currentX += measureWidth;
  }

  return layouts;
}

function calculateMeasureWidth(
  measure: Measure,
  config: StaffLayoutConfig
): number {
  // Base width + additional width per element
  const baseWidth = config.minMeasureWidth;
  const perElement = 30; // pixels per note/rest
  const contentWidth = measure.elements.length * perElement;

  return Math.min(
    Math.max(baseWidth, contentWidth),
    config.maxMeasureWidth
  );
}
```

### Pattern 5: Gesture Handler for Note Input
**What:** Handle tap and pan gestures for note placement and pitch adjustment
**When to use:** Capturing user input on the staff
**Example:**
```typescript
// Source: React Native Gesture Handler docs
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, runOnJS } from 'react-native-reanimated';

interface NoteInputGestureProps {
  stave: Stave;
  onNotePlace: (pitch: Pitch, beatPosition: Fraction) => void;
  onPitchPreview: (snapY: number | null) => void;
}

function useNoteInputGesture({
  stave,
  onNotePlace,
  onPitchPreview,
}: NoteInputGestureProps) {
  const previewY = useSharedValue<number | null>(null);

  const tapGesture = Gesture.Tap()
    .onEnd((event) => {
      'worklet';
      const { y } = event;
      // Run pitch calculation on JS thread
      runOnJS(handleTap)(y);
    });

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      'worklet';
      const { y } = event;
      // Update preview position for visual feedback
      previewY.value = y;
      runOnJS(handlePanUpdate)(y);
    })
    .onEnd((event) => {
      'worklet';
      previewY.value = null;
      runOnJS(handlePanEnd)(event.y);
    });

  const handleTap = (y: number) => {
    const { pitch, snapY } = touchYToPitch(y, stave, 'treble');
    onNotePlace(pitch, currentBeatPosition);
  };

  const handlePanUpdate = (y: number) => {
    const { snapY } = touchYToPitch(y, stave, 'treble');
    onPitchPreview(snapY);
  };

  const handlePanEnd = (y: number) => {
    const { pitch } = touchYToPitch(y, stave, 'treble');
    onNotePlace(pitch, currentBeatPosition);
    onPitchPreview(null);
  };

  // Compose gestures - tap takes priority
  const gesture = Gesture.Exclusive(tapGesture, panGesture);

  return { gesture, previewY };
}
```

### Anti-Patterns to Avoid

- **Re-rendering entire VexFlow context on every state change:** VexFlow re-renders are expensive. Use React.memo and only re-render affected measures.
- **Storing VexFlow objects in React state:** VexFlow objects (Stave, StaveNote) are not serializable. Store only the data model (Composition), convert to VexFlow on render.
- **Blocking UI thread with VexFlow rendering:** Rendering complex scores can cause jank. Consider web workers or incremental rendering for large scores.
- **Using Canvas backend for interactive elements:** SVG backend allows easier hit testing and element selection. Canvas requires manual coordinate tracking.
- **Manual touch coordinate calculation without snapping:** Always snap Y coordinates to nearest line/space to prevent ambiguous pitch placement.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Music notation rendering | Custom SVG/Canvas drawing | VexFlow | Years of music engraving rules built in, handles beaming, stem direction, accidentals |
| Key signature accidentals | Manual accidental tracking | `Accidental.applyAccidentals()` | Handles key context, cancellation naturals, chord voicing |
| Gesture handling | PanResponder | react-native-gesture-handler | Native thread performance, proper gesture composition |
| Y-to-pitch conversion | Manual pixel math | `stave.getLineForY()` | Handles staff spacing, headroom, clef offsets |
| Duration arithmetic | Manual fraction math | Fraction.js (from Phase 2) | Already in use, handles reduction, comparison |

**Key insight:** VexFlow handles music engraving rules (stem direction, beaming, accidental placement) that would take months to implement correctly. Focus application code on the interactive layer, not rendering internals.

## Common Pitfalls

### Pitfall 1: VexFlow Font Loading Race Condition
**What goes wrong:** VexFlow renders without music glyphs, showing squares or nothing
**Why it happens:** `VexFlow.loadFonts()` is async, rendering starts before fonts load
**How to avoid:**
- Load fonts at app startup, before any VexFlow rendering
- Show loading state until fonts are ready
- Use `await VexFlow.loadFonts()` or Expo's font loading hooks
**Warning signs:**
- Notes render as empty boxes
- Clefs and time signatures missing
- Works on web but not mobile

**Code example:**
```typescript
// App startup
import * as Font from 'expo-font';

async function loadFonts() {
  await Font.loadAsync({
    'Bravura': require('./assets/fonts/Bravura.otf'),
    'Academico': require('./assets/fonts/Academico.otf'),
  });
  // Then configure VexFlow
  VexFlow.setFonts('Bravura', 'Academico');
}
```

### Pitfall 2: Stave Coordinate Mismatch
**What goes wrong:** Taps place notes at wrong pitch, off by several lines
**Why it happens:** Touch coordinates are relative to parent view, not stave origin
**How to avoid:**
- Always subtract stave's absolute position from touch coordinates
- Use `measure` callback on stave container to get actual position
- Account for scroll position if staff is scrollable
**Warning signs:**
- Notes consistently off by same amount
- Works at top of screen, wrong at bottom
- Different behavior between measures

### Pitfall 3: VexFlow Voice Tick Count Errors
**What goes wrong:** "Too many ticks" or "Not enough ticks" error when rendering
**Why it happens:** Sum of note durations doesn't match time signature
**How to avoid:**
- Validate measure completeness before rendering
- Use `Formatter.FormatAndDraw()` which is more lenient
- Fill incomplete measures with rests
**Warning signs:**
- Error thrown during `voice.draw()`
- Works until user adds specific note combination
- Error message mentions "ticks"

**Code example:**
```typescript
// Fill measure with rest if incomplete
function ensureMeasureComplete(
  elements: MeasureElement[],
  timeSignature: TimeSignature
): MeasureElement[] {
  const expected = new Fraction(timeSignature.numerator, timeSignature.denominator);
  const actual = sumDurations(elements);

  if (actual.compare(expected) < 0) {
    const remaining = expected.sub(actual);
    return [
      ...elements,
      createRest({ numerator: remaining.n, denominator: remaining.d }),
    ];
  }
  return elements;
}
```

### Pitfall 4: Re-render Performance with Large Compositions
**What goes wrong:** UI becomes sluggish when composition has many measures
**Why it happens:** VexFlow re-renders all measures on any state change
**How to avoid:**
- Only render visible measures (virtualization)
- Memoize measure rendering with React.memo + proper deps
- Consider off-screen measures as static images
**Warning signs:**
- Adding a note takes noticeable time
- Scroll stutters on large compositions
- Memory usage grows linearly with measures

### Pitfall 5: Selection State Sync Issues
**What goes wrong:** Selected note UI doesn't match state, or edit affects wrong note
**Why it happens:** Selection stored by element ID but elements re-created on render
**How to avoid:**
- Use stable element IDs (from Phase 2 factories)
- Store selection as element ID, not element reference
- Clear selection when measure structure changes
**Warning signs:**
- Delete deletes wrong note
- Selection highlight on one note, edit affects another
- Selection persists to non-existent note

## Code Examples

Verified patterns from official sources:

### VexFlow Basic Score Rendering
```typescript
// Source: VexFlow 5 documentation
import { Stave, StaveNote, Voice, Formatter, Renderer } from 'vexflow';

function renderMeasure(
  context: RenderContext,
  measure: Measure,
  x: number,
  y: number,
  width: number,
  clef: string,
  timeSignature: TimeSignature
) {
  // Create stave
  const stave = new Stave(x, y, width);
  stave.addClef(clef);
  stave.addTimeSignature(`${timeSignature.numerator}/${timeSignature.denominator}`);
  stave.setContext(context).draw();

  // Convert elements to StaveNotes
  const staveNotes = measure.elements.map(el => noteElementToStaveNote(el, clef));

  // Create voice
  const voice = new Voice({
    num_beats: timeSignature.numerator,
    beat_value: timeSignature.denominator,
  });
  voice.addTickables(staveNotes);

  // Format and draw
  new Formatter().joinVoices([voice]).format([voice], width - 50);
  voice.draw(context, stave);

  return stave; // Return for coordinate calculations
}
```

### Apply Key Signature Accidentals
```typescript
// Source: VexFlow Accidental.applyAccidentals documentation
import { Accidental, Voice } from 'vexflow';

function renderWithKeySignature(
  voices: Voice[],
  keySignature: KeySignature
) {
  // Convert fifths to VexFlow key string
  const keyMap: Record<number, string> = {
    '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab',
    '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C',
    '1': 'G', '2': 'D', '3': 'A', '4': 'E',
    '5': 'B', '6': 'F#', '7': 'C#',
  };
  const key = keyMap[keySignature.fifths] ?? 'C';

  // Apply accidentals based on key signature
  // This adds accidentals only when they differ from key
  Accidental.applyAccidentals(voices, key);
}
```

### vexflow-react-native-svg Integration
```typescript
// Source: vexflow-react-native-svg documentation
import { VexFlowScore, useVexFlowContext } from 'vexflow-react-native-svg';
import { Stave, Voice, Formatter } from 'vexflow';

function ScoreView({ composition }: { composition: Composition }) {
  const handleDraw = useCallback((context: RenderContext) => {
    const firstMeasure = composition.tracks[0]?.parts[0]?.voices[0]?.measures[0];
    if (!firstMeasure) return;

    const stave = new Stave(10, 40, 400);
    stave.addClef('treble');
    stave.addTimeSignature('4/4');
    stave.setContext(context).draw();

    const notes = firstMeasure.elements.map(el => noteElementToStaveNote(el, 'treble'));
    const voice = new Voice({ num_beats: 4, beat_value: 4 });
    voice.addTickables(notes);

    new Formatter().joinVoices([voice]).format([voice], 350);
    voice.draw(context, stave);
  }, [composition]);

  return (
    <VexFlowScore
      width={450}
      height={150}
      onDraw={handleDraw}
      onElementPress={(elementId) => {
        console.log('Pressed element:', elementId);
      }}
    />
  );
}
```

### Duration Toolbar Component
```typescript
// Source: Application pattern based on CONTEXT.md decisions
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import type { Duration } from 'types';

const DURATIONS: { label: string; value: Duration }[] = [
  { label: 'W', value: { numerator: 1, denominator: 1 } },
  { label: 'H', value: { numerator: 1, denominator: 2 } },
  { label: 'Q', value: { numerator: 1, denominator: 4 } },
  { label: '8', value: { numerator: 1, denominator: 8 } },
  { label: '16', value: { numerator: 1, denominator: 16 } },
];

interface ToolbarProps {
  selectedDuration: Duration;
  onDurationSelect: (duration: Duration) => void;
  isRestMode: boolean;
  onRestModeToggle: () => void;
  isDotted: boolean;
  onDottedToggle: () => void;
}

function DurationToolbar({
  selectedDuration,
  onDurationSelect,
  isRestMode,
  onRestModeToggle,
  isDotted,
  onDottedToggle,
}: ToolbarProps) {
  return (
    <View style={styles.toolbar}>
      {DURATIONS.map(({ label, value }) => (
        <TouchableOpacity
          key={label}
          style={[
            styles.button,
            isEqual(selectedDuration, value) && styles.selected,
          ]}
          onPress={() => onDurationSelect(value)}
        >
          <Text>{label}</Text>
        </TouchableOpacity>
      ))}

      <TouchableOpacity
        style={[styles.button, isRestMode && styles.selected]}
        onPress={onRestModeToggle}
      >
        <Text>Rest</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, isDotted && styles.selected]}
        onPress={onDottedToggle}
      >
        <Text>Dot</Text>
      </TouchableOpacity>
    </View>
  );
}

function isEqual(a: Duration, b: Duration): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

function applyDot(duration: Duration): Duration {
  // Dotted duration = 1.5x original = 3/2 * original
  return {
    numerator: duration.numerator * 3,
    denominator: duration.denominator * 2,
  };
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| VexFlow Canvas rendering | SVG rendering for interactivity | VexFlow 4.x | SVG enables element-level touch handling |
| Custom React Native VexFlow integration | vexflow-react-native-svg package | Dec 2025 | Native SVG rendering without WebView |
| Manual gesture coordinate handling | Gesture Handler v2 with worklets | RNGH 2.x | UI thread gesture handling, smoother |
| Bitmap fonts in VexFlow | SMuFL OTF fonts (Bravura) | VexFlow 4.x | Better rendering quality, standard format |

**Deprecated/outdated:**
- **react-native-vexflow (RechieKho):** Not maintained, only 1 commit, use vexflow-react-native-svg instead
- **VexFlow 3.x API:** Version 4+ has significant API changes, 5.0 is current
- **PanResponder for gestures:** Use react-native-gesture-handler for native performance

## Open Questions

Things that couldn't be fully resolved:

1. **Optimal Measure Width Calculation**
   - What we know: VexFlow's Formatter can calculate minimum widths, but doesn't account for screen constraints
   - What's unclear: Best algorithm for balancing consistent spacing vs fitting viewport
   - Recommendation: Start with fixed width per beat, adjust based on user testing. Can refine algorithm later.

2. **Virtualization Strategy for Large Compositions**
   - What we know: React Native virtualized lists (FlatList/FlashList) expect uniform item heights
   - What's unclear: Whether to virtualize by measure, by staff line, or by screen region
   - Recommendation: Start without virtualization (most compositions are small). Add FlashList by staff line if performance degrades at 50+ measures.

3. **Multi-Voice Editing**
   - What we know: VexFlow supports multiple voices per stave, Phase 2 data model has Voice type
   - What's unclear: UI for selecting which voice to edit, visual differentiation
   - Recommendation: Defer multi-voice editing to later phase. Phase 3 targets single-voice basic editing.

4. **Undo/Redo Granularity for Drag Operations**
   - What we know: Zundo tracks state changes, drag operations may cause many intermediate states
   - What's unclear: Whether to batch drag operations or record each movement
   - Recommendation: Only record final position on gesture end, not intermediate movements. Use `temporal.pause()` during drag if needed.

## Sources

### Primary (HIGH confidence)
- [VexFlow GitHub](https://github.com/vexflow/vexflow) - Version 5.0.0, API reference
- [VexFlow EasyScore Wiki](https://github.com/0xfe/vexflow/wiki/Using-EasyScore) - Note string format, syntax
- [vexflow-react-native-svg](https://libraries.io/npm/vexflow-react-native-svg) - Version 1.0.3, React Native integration
- [React Native Gesture Handler Docs](https://docs.swmansion.com/react-native-gesture-handler/docs/) - Pan/tap gesture API
- [VexFlow stave.js](http://www.vexflow.com/build/docs/stave.html) - getYForLine, getLineForY, coordinate methods

### Secondary (MEDIUM confidence)
- [VexFlow Formatter documentation](http://www.vexflow.com/build/docs/formatter.html) - formatAndDraw, voice formatting
- [VexFlow Accidental.applyAccidentals](http://www.vexflow.com/build/docs/accidental.html) - Key signature handling
- [VexUI Editor](http://andrebakker.github.io/VexUI/) - Reference for note input interaction patterns
- [VexFlow Input Events Issue #371](https://github.com/0xfe/vexflow/issues/371) - SVG interactivity discussion

### Tertiary (LOW confidence - needs validation)
- [standalone-vexflow-context](https://github.com/panarch/standalone-vexflow-context) - Alternative RN integration approach
- Multi-measure line break discussions - VexFlow requires manual layout management

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - vexflow-react-native-svg is purpose-built for this use case, VexFlow 5.x is stable
- Architecture patterns: MEDIUM-HIGH - Patterns derived from VexFlow docs and React Native best practices, but specific integration patterns may need adjustment
- Touch interaction: MEDIUM - Y-to-pitch mapping uses documented VexFlow methods, but exact UX may need tuning
- Multi-measure layout: MEDIUM - VexFlow doesn't auto-layout, algorithm needs implementation and testing
- Performance: LOW - Virtualization strategy needs profiling with real compositions

**Research date:** 2026-01-27
**Valid until:** 2026-02-27 (30 days - VexFlow 5.x is stable, vexflow-react-native-svg recently released)
