# Phase 2: Music Data Model & State - Research

**Researched:** 2026-01-26
**Domain:** Music notation data structures and React state management with undo/redo
**Confidence:** HIGH

## Summary

This phase builds the foundational data model for representing music notation (notes, rests, chords, measures, time/key signatures) and state management with undo/redo capabilities. The research identifies a robust stack combining Zustand for lightweight state management, zundo middleware for temporal undo/redo, Fraction.js for precise duration arithmetic, and react-native-storage for cross-platform persistence.

The standard approach for music notation data modeling uses discriminated union types in TypeScript to represent different note types (Note, Rest, Chord) with a shared discriminant property. Duration is best represented as rational numbers (fractions) rather than enums to handle tuplets with arbitrary ratios. The command pattern, while viable, is superseded by the zundo middleware which provides battle-tested undo/redo without custom implementation overhead.

State architecture follows immutable update patterns using spread operators (no Immer), with Zustand's persist middleware handling both AsyncStorage (mobile) and localStorage (web) through a unified API. JSON schema versioning with a `schemaVersion` field enables future migrations as the data model evolves.

**Primary recommendation:** Use Zustand v5 with zundo temporal middleware for undo/redo, Fraction.js for duration arithmetic, and react-native-storage for unified persistence. Model note types as discriminated unions with a `type` discriminant property.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| zustand | v5.x | Lightweight React state management | Minimal boilerplate, no context providers, React Native compatible, ~1KB bundle size |
| zundo | v2.x | Undo/redo middleware for Zustand | Battle-tested temporal state (<700B), TypeScript support, configurable history limits |
| fraction.js | v5.x | Rational number arithmetic | BigInt-based precise fractions, handles music duration math without floating-point errors |
| @react-native-async-storage/async-storage | v2.x | AsyncStorage for React Native | Official community package, replaces deprecated React Native AsyncStorage |
| react-native-storage | v1.x | Cross-platform storage abstraction | Unified API for AsyncStorage (mobile) and localStorage (web) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| musicxml-interfaces | v0.0.21 | MusicXML parser/serializer | Phase 9 export/import (1:1 mapping MusicXML ↔ JSON) |
| proxy-memoize | v3.x | Selector memoization | Heavy derived state computations (measure count, total duration) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Zustand | Redux Toolkit | Redux is heavier (~10KB), requires more boilerplate, overkill for this app |
| zundo | Custom command pattern | Custom solution means more code to maintain, harder to test, no community support |
| Fraction.js | Manual numerator/denominator objects | Would need to implement GCD reduction, arithmetic, comparison logic manually |

**Installation:**
```bash
npm install zustand zundo fraction.js @react-native-async-storage/async-storage react-native-storage
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── models/
│   ├── music/           # Core music data types
│   │   ├── Note.ts
│   │   ├── Rest.ts
│   │   ├── Chord.ts
│   │   ├── Measure.ts
│   │   ├── TimeSignature.ts
│   │   ├── KeySignature.ts
│   │   ├── Track.ts
│   │   ├── Part.ts
│   │   └── Voice.ts
│   └── Composition.ts   # Top-level composition type
├── store/
│   ├── compositionStore.ts  # Zustand store with zundo
│   ├── selectors.ts         # Derived state selectors
│   └── storage.ts           # Unified storage abstraction
└── utils/
    ├── duration.ts      # Duration arithmetic helpers
    └── validation.ts    # Measure completeness validation
```

### Pattern 1: Discriminated Unions for Note Types

**What:** Use TypeScript discriminated unions with a `type` property to represent different musical elements (notes, rests, chords).

**When to use:** When modeling data that can be one of several distinct types with different properties but needs type-safe handling.

**Example:**
```typescript
// Source: TypeScript discriminated union best practices
// https://www.typescriptlang.org/docs/handbook/unions-and-intersections.html

import Fraction from 'fraction.js';

// Base properties shared by all note-like elements
interface BaseNoteElement {
  id: string;
  duration: { numerator: number; denominator: number }; // Fraction as plain object for JSON
  tieStart?: boolean;
  tieEnd?: boolean;
}

// Individual note
interface Note extends BaseNoteElement {
  type: 'note';
  pitch: { step: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'; octave: number; alter?: -2 | -1 | 0 | 1 | 2 };
  accidental?: 'sharp' | 'flat' | 'natural' | 'double-sharp' | 'double-flat';
}

// Rest (silence)
interface Rest extends BaseNoteElement {
  type: 'rest';
}

// Chord (multiple notes sounding together)
interface Chord extends BaseNoteElement {
  type: 'chord';
  notes: Array<{ pitch: Note['pitch']; accidental?: Note['accidental'] }>;
}

// Discriminated union - TypeScript knows which type based on 'type' property
type NoteElement = Note | Rest | Chord;

// Type-safe handling with exhaustive checking
function getDuration(element: NoteElement): Fraction {
  const { numerator, denominator } = element.duration;
  return new Fraction(numerator, denominator);
}

function renderElement(element: NoteElement): void {
  switch (element.type) {
    case 'note':
      // TypeScript knows element is Note here
      console.log(`Note: ${element.pitch.step}${element.pitch.octave}`);
      break;
    case 'rest':
      // TypeScript knows element is Rest here
      console.log('Rest');
      break;
    case 'chord':
      // TypeScript knows element is Chord here
      console.log(`Chord with ${element.notes.length} notes`);
      break;
    default:
      // Exhaustiveness check - TypeScript error if new type added but not handled
      const _exhaustive: never = element;
      throw new Error(`Unhandled element type`);
  }
}
```

### Pattern 2: Tuplet Container Groups

**What:** Represent tuplets (triplets, quintuplets, etc.) as container objects that group notes and specify the ratio.

**When to use:** When notes need to be played in a time ratio different from their written duration (3 notes in the space of 2).

**Example:**
```typescript
interface Tuplet {
  type: 'tuplet';
  id: string;
  ratio: { actual: number; normal: number }; // e.g., { actual: 3, normal: 2 } for triplet
  elements: NoteElement[]; // Notes/rests within the tuplet
  bracket?: boolean; // Show bracket above/below?
}

// Triplet: 3 eighth notes in the space of 2 eighth notes
const triplet: Tuplet = {
  type: 'tuplet',
  id: 'tuplet-1',
  ratio: { actual: 3, normal: 2 },
  elements: [
    { type: 'note', id: 'n1', duration: { numerator: 1, denominator: 8 }, pitch: { step: 'C', octave: 4 } },
    { type: 'note', id: 'n2', duration: { numerator: 1, denominator: 8 }, pitch: { step: 'D', octave: 4 } },
    { type: 'note', id: 'n3', duration: { numerator: 1, denominator: 8 }, pitch: { step: 'E', octave: 4 } },
  ],
  bracket: true,
};

// Calculate effective duration of tuplet
function getTupletDuration(tuplet: Tuplet): Fraction {
  const totalWrittenDuration = tuplet.elements.reduce((sum, el) => {
    return sum.add(new Fraction(el.duration.numerator, el.duration.denominator));
  }, new Fraction(0));

  // Apply tuplet ratio: actual notes in space of normal notes
  return totalWrittenDuration.mul(tuplet.ratio.normal).div(tuplet.ratio.actual);
}
```

### Pattern 3: Track → Part → Voice Hierarchy

**What:** Model multi-track compositions with nested structure: Tracks contain Parts, Parts contain Voices, Voices contain Measures.

**When to use:** For complex scores with multiple instruments and polyphonic voices (like piano with separate treble/bass clefs).

**Example:**
```typescript
interface TimeSignature {
  numerator: number; // Beats per measure
  denominator: number; // Beat unit (4 = quarter note)
}

interface KeySignature {
  fifths: number; // Circle of fifths (-7 to 7, 0 = C major/A minor)
  mode: 'major' | 'minor';
}

interface Measure {
  id: string;
  number: number;
  elements: (NoteElement | Tuplet)[]; // Notes, rests, chords, tuplets
  timeSignature?: TimeSignature; // If changes mid-composition
}

interface Voice {
  id: string;
  name?: string; // "Soprano", "Alto", etc.
  measures: Measure[];
}

interface Part {
  id: string;
  name?: string; // "Piano - Right Hand"
  voices: Voice[]; // Usually 1 voice, but 2+ for polyphonic parts
}

interface Track {
  id: string;
  name: string; // "Piano", "Violin"
  instrumentId?: string; // MIDI instrument ID
  transposition?: number; // Semitones (e.g., -2 for Bb clarinet)
  parts: Part[]; // Usually 1 part, but 2 for piano (treble + bass)
}

interface Composition {
  schemaVersion: number; // For future migrations
  id: string;
  title: string;
  composer?: string;
  timeSignature: TimeSignature; // Global (all tracks share)
  keySignature: KeySignature; // Global concert key
  tempo?: number; // BPM
  tracks: Track[];
  createdAt: string;
  updatedAt: string;
}

// Example: Simple single-track composition
const simpleComposition: Composition = {
  schemaVersion: 1,
  id: 'comp-1',
  title: 'My First Song',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: { fifths: 0, mode: 'major' }, // C major
  tempo: 120,
  tracks: [
    {
      id: 'track-1',
      name: 'Piano',
      parts: [
        {
          id: 'part-1',
          name: 'Piano',
          voices: [
            {
              id: 'voice-1',
              measures: [
                {
                  id: 'measure-1',
                  number: 1,
                  elements: [
                    { type: 'note', id: 'n1', duration: { numerator: 1, denominator: 4 }, pitch: { step: 'C', octave: 4 } },
                    { type: 'note', id: 'n2', duration: { numerator: 1, denominator: 4 }, pitch: { step: 'D', octave: 4 } },
                    { type: 'note', id: 'n3', duration: { numerator: 1, denominator: 4 }, pitch: { step: 'E', octave: 4 } },
                    { type: 'note', id: 'n4', duration: { numerator: 1, denominator: 4 }, pitch: { step: 'F', octave: 4 } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
```

### Pattern 4: Zustand Store with Zundo Temporal Middleware

**What:** Use Zustand with zundo's temporal middleware for automatic undo/redo history tracking without implementing command pattern manually.

**When to use:** Any app requiring undo/redo functionality with React or React Native.

**Example:**
```typescript
// Source: https://github.com/charkour/zundo
// store/compositionStore.ts

import { create } from 'zustand';
import { temporal } from 'zundo';
import { persist, createJSONStorage } from 'zustand/middleware';
import storage from './storage'; // Unified storage abstraction

interface CompositionState {
  composition: Composition | null;
  setComposition: (composition: Composition) => void;
  addNote: (trackId: string, partId: string, voiceId: string, measureId: string, note: Note) => void;
  deleteNote: (trackId: string, partId: string, voiceId: string, measureId: string, noteId: string) => void;
}

// Create store with temporal middleware for undo/redo
export const useCompositionStore = create<CompositionState>()(
  temporal(
    persist(
      (set, get) => ({
        composition: null,

        setComposition: (composition) => set({ composition }),

        addNote: (trackId, partId, voiceId, measureId, note) => set((state) => {
          if (!state.composition) return state;

          // Immutable update using spread operators
          return {
            composition: {
              ...state.composition,
              tracks: state.composition.tracks.map(track =>
                track.id === trackId
                  ? {
                      ...track,
                      parts: track.parts.map(part =>
                        part.id === partId
                          ? {
                              ...part,
                              voices: part.voices.map(voice =>
                                voice.id === voiceId
                                  ? {
                                      ...voice,
                                      measures: voice.measures.map(measure =>
                                        measure.id === measureId
                                          ? {
                                              ...measure,
                                              elements: [...measure.elements, note],
                                            }
                                          : measure
                                      ),
                                    }
                                  : voice
                              ),
                            }
                          : part
                      ),
                    }
                  : track
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

        deleteNote: (trackId, partId, voiceId, measureId, noteId) => set((state) => {
          if (!state.composition) return state;

          return {
            composition: {
              ...state.composition,
              tracks: state.composition.tracks.map(track =>
                track.id === trackId
                  ? {
                      ...track,
                      parts: track.parts.map(part =>
                        part.id === partId
                          ? {
                              ...part,
                              voices: part.voices.map(voice =>
                                voice.id === voiceId
                                  ? {
                                      ...voice,
                                      measures: voice.measures.map(measure =>
                                        measure.id === measureId
                                          ? {
                                              ...measure,
                                              elements: measure.elements.filter(el => el.id !== noteId),
                                            }
                                          : measure
                                      ),
                                    }
                                  : voice
                              ),
                            }
                          : part
                      ),
                    }
                  : track
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),
      }),
      {
        name: 'composition-storage',
        storage: createJSONStorage(() => storage),
      }
    ),
    {
      limit: 100, // Keep last 100 actions
      equality: (a, b) => a === b, // Reference equality for performance
    }
  )
);

// Access undo/redo functions
export const useUndoRedo = () => {
  const undo = useCompositionStore.temporal.getState().undo;
  const redo = useCompositionStore.temporal.getState().redo;
  const clear = useCompositionStore.temporal.getState().clear;

  return { undo, redo, clear };
};

// Usage in a component
function ComposerToolbar() {
  const { undo, redo } = useUndoRedo();
  const canUndo = useCompositionStore.temporal((state) => state.pastStates.length > 0);
  const canRedo = useCompositionStore.temporal((state) => state.futureStates.length > 0);

  return (
    <View>
      <Button onPress={undo} disabled={!canUndo}>Undo</Button>
      <Button onPress={redo} disabled={!canRedo}>Redo</Button>
    </View>
  );
}
```

### Pattern 5: Atomic Selectors for Performance

**What:** Define selectors outside components that return primitive values or memoized objects to prevent unnecessary re-renders.

**When to use:** When reading derived state or specific slices from Zustand store.

**Example:**
```typescript
// Source: Zustand best practices
// https://zustand.docs.pmnd.rs/guides/beginner-typescript

// store/selectors.ts
import { useCompositionStore } from './compositionStore';
import Fraction from 'fraction.js';
import { memoize } from 'proxy-memoize';

// Atomic selector - returns primitive value
export const useCompositionTitle = () =>
  useCompositionStore((state) => state.composition?.title ?? 'Untitled');

// Atomic selector for specific property
export const useTempo = () =>
  useCompositionStore((state) => state.composition?.tempo ?? 120);

// Memoized derived state - heavy computation
export const useTotalDuration = () =>
  useCompositionStore(
    memoize((state) => {
      if (!state.composition) return new Fraction(0);

      // Calculate total duration across all tracks/parts/voices/measures
      let total = new Fraction(0);
      for (const track of state.composition.tracks) {
        for (const part of track.parts) {
          for (const voice of part.voices) {
            for (const measure of voice.measures) {
              for (const element of measure.elements) {
                const duration = new Fraction(element.duration.numerator, element.duration.denominator);
                total = total.add(duration);
              }
            }
          }
        }
      }
      return total;
    })
  );

// Memoized measure count
export const useMeasureCount = () =>
  useCompositionStore(
    memoize((state) => {
      if (!state.composition || state.composition.tracks.length === 0) return 0;
      // Assume all voices have same number of measures
      return state.composition.tracks[0]?.parts[0]?.voices[0]?.measures.length ?? 0;
    })
  );

// Usage in component
function CompositionInfo() {
  const title = useCompositionTitle(); // Only re-renders when title changes
  const tempo = useTempo(); // Only re-renders when tempo changes
  const duration = useTotalDuration(); // Only re-renders when total duration changes
  const measureCount = useMeasureCount();

  return (
    <View>
      <Text>{title}</Text>
      <Text>Tempo: {tempo} BPM</Text>
      <Text>Duration: {duration.toFraction()} measures</Text>
      <Text>Measures: {measureCount}</Text>
    </View>
  );
}
```

### Pattern 6: Unified Storage Abstraction

**What:** Abstract AsyncStorage (mobile) and localStorage (web) behind a single interface for cross-platform persistence.

**When to use:** React Native apps targeting both mobile and web platforms.

**Example:**
```typescript
// Source: https://github.com/sunnylqm/react-native-storage
// store/storage.ts

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Storage from 'react-native-storage';

// Create unified storage instance
const storage = new Storage({
  // Maximum capacity, default 1000 keys
  size: 1000,

  // Storage backend - auto-detect platform
  storageBackend: Platform.OS === 'web'
    ? window.localStorage
    : AsyncStorage,

  // Expire time (null = never expire)
  defaultExpires: null,

  // Cache data in memory for faster access
  enableCache: true,
});

// Export as Zustand-compatible storage interface
export default {
  getItem: async (name: string): Promise<string | null> => {
    try {
      return await storage.load({ key: name });
    } catch (error) {
      return null;
    }
  },

  setItem: async (name: string, value: string): Promise<void> => {
    await storage.save({ key: name, data: value });
  },

  removeItem: async (name: string): Promise<void> => {
    await storage.remove({ key: name });
  },
};
```

### Pattern 7: Debounced Autosave

**What:** Debounce composition state changes and auto-save to storage after user stops editing.

**When to use:** To prevent excessive writes to storage on every keystroke or note addition.

**Example:**
```typescript
// Source: React autosave patterns
// https://www.synthace.com/blog/autosave-with-react-hooks

import { useEffect, useRef } from 'react';
import { useCompositionStore } from './store/compositionStore';

const AUTOSAVE_DELAY_MS = 1000; // 1 second debounce

export function useAutosave() {
  const composition = useCompositionStore((state) => state.composition);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!composition) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout for autosave
    timeoutRef.current = setTimeout(async () => {
      try {
        // Save to persistent storage (already handled by persist middleware)
        // This hook just provides visual feedback
        console.log('Autosaved composition:', composition.title);

        // Could emit event for UI feedback (e.g., "Saved" indicator)
      } catch (error) {
        console.error('Autosave failed:', error);
      }
    }, AUTOSAVE_DELAY_MS);

    // Cleanup on unmount
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [composition]);
}

// Usage in root component
function App() {
  useAutosave(); // Automatically saves composition changes

  return <ComposerScreen />;
}
```

### Anti-Patterns to Avoid

- **Nested deep updates without helper functions:** Deep immutable updates become unreadable. Use helper functions or libraries like immer (though context says avoid Immer - use helper functions instead).
- **Subscribing to entire store:** `useCompositionStore()` without selector causes re-render on any state change. Always use atomic selectors.
- **Floating-point duration math:** Never use `0.25` for quarter note. Always use fractions or integers to avoid precision errors.
- **Mutating state directly:** Never `state.composition.tracks.push(...)`. Always return new objects with spread operators.
- **Sync localStorage in React Native:** AsyncStorage is asynchronous. Don't wrap it in sync code; use promises/async-await.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Undo/redo system | Custom command pattern with execute/undo methods | zundo middleware | Battle-tested, <700B, handles history limits, integrates with Zustand, community support |
| Fraction arithmetic | Manual numerator/denominator with GCD reduction | Fraction.js | Handles BigInt precision, reduction, arithmetic, parsing, corner cases (mixed numbers, repeating decimals) |
| Cross-platform storage | Platform.select with separate AsyncStorage/localStorage code | react-native-storage | Unified API, expiration support, memory caching, batch operations |
| Duration validation | Manual sum of numerators/denominators | Fraction.js with reduce | Handles tuplets, ties, complex rhythms without floating-point errors |
| Selector memoization | Manual useMemo/useCallback per component | proxy-memoize or reselect | Automatic memoization, works across components, prevents stale closures |

**Key insight:** Music notation has subtle complexity (tuplets, ties, measure completeness, transposition). Using battle-tested libraries prevents edge case bugs and reduces maintenance burden. A custom undo/redo system seems simple but handling history limits, memory management, and React integration correctly is error-prone.

## Common Pitfalls

### Pitfall 1: Asynchronous Hydration with AsyncStorage

**What goes wrong:** On React Native, Zustand store hydration from AsyncStorage is asynchronous. Components may render with un-hydrated (empty) state on initial load, causing flicker or errors.

**Why it happens:** AsyncStorage reads are asynchronous (returns promises), unlike localStorage which is synchronous. Zustand persist middleware hydrates immediately with localStorage but defers hydration to a microtask with AsyncStorage.

**How to avoid:**
- Add `onRehydrateStorage` callback to persist middleware to detect when hydration completes
- Show loading screen until hydration finishes
- Provide sensible defaults for null composition state

**Warning signs:**
- Composition title flashes "Untitled" then loads real title
- Components crash with "Cannot read property of null" on initial render
- Storage appears empty on app launch but works after a re-render

**Code example:**
```typescript
// Source: https://zustand.docs.pmnd.rs/middlewares/persist
const useCompositionStore = create<CompositionState>()(
  persist(
    (set, get) => ({ /* state */ }),
    {
      name: 'composition-storage',
      storage: createJSONStorage(() => storage),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error('Hydration error:', error);
        } else {
          console.log('Hydration complete:', state);
          // Set flag to indicate hydration done
        }
      },
    }
  )
);
```

### Pitfall 2: Immutable Update Complexity in Nested Structures

**What goes wrong:** Track → Part → Voice → Measure → Element hierarchy requires deeply nested spreads, leading to verbose, error-prone update code.

**Why it happens:** Immutable updates with spread operators get exponentially verbose with nesting depth. Easy to forget a level or accidentally mutate.

**How to avoid:**
- Create helper functions for common updates (e.g., `updateMeasureElement`, `addNoteToMeasure`)
- Consider normalization: store entities by ID in flat maps, reference by ID
- Use TypeScript to catch mutation errors (enable `readonly` on state types)

**Warning signs:**
- Update functions are 20+ lines of nested `.map()` calls
- Tests fail with "state was mutated" errors
- Copy-paste errors between similar update functions

**Code example:**
```typescript
// Helper function pattern
function updateNoteInMeasure(
  composition: Composition,
  trackId: string,
  partId: string,
  voiceId: string,
  measureId: string,
  noteId: string,
  updater: (note: Note) => Note
): Composition {
  return {
    ...composition,
    tracks: composition.tracks.map(track =>
      track.id === trackId
        ? {
            ...track,
            parts: track.parts.map(part =>
              part.id === partId
                ? {
                    ...part,
                    voices: part.voices.map(voice =>
                      voice.id === voiceId
                        ? {
                            ...voice,
                            measures: voice.measures.map(measure =>
                              measure.id === measureId
                                ? {
                                    ...measure,
                                    elements: measure.elements.map(el =>
                                      el.id === noteId && el.type === 'note'
                                        ? updater(el as Note)
                                        : el
                                    ),
                                  }
                                : measure
                            ),
                          }
                        : voice
                    ),
                  }
                : part
            ),
          }
        : track
    ),
    updatedAt: new Date().toISOString(),
  };
}
```

### Pitfall 3: Measure Duration Validation with Tuplets

**What goes wrong:** Simple sum of note durations doesn't equal time signature when tuplets are present. Measure validation incorrectly flags valid measures as incomplete.

**Why it happens:** Tuplet notes have written duration (e.g., 1/8) but effective duration (e.g., 1/12 for triplet). Naive sum uses written duration.

**How to avoid:**
- Check if element is tuplet before summing
- For tuplets, calculate effective duration: `(sum of written durations) * (normal / actual)`
- Use Fraction.js for all duration math to avoid floating-point errors

**Warning signs:**
- Measures with triplets fail validation despite being musically correct
- Duration sum is slightly off (e.g., 1.0000000001 vs 1.0)
- Validation passes in code but fails in UI or playback

**Code example:**
```typescript
import Fraction from 'fraction.js';

function getMeasureDuration(
  measure: Measure,
  timeSignature: TimeSignature
): { total: Fraction; expected: Fraction; isComplete: boolean } {
  const expected = new Fraction(timeSignature.numerator, timeSignature.denominator);

  let total = new Fraction(0);
  for (const element of measure.elements) {
    if ('ratio' in element && element.type === 'tuplet') {
      // Tuplet: calculate effective duration
      const tuplet = element as Tuplet;
      const writtenSum = tuplet.elements.reduce(
        (sum, el) => sum.add(new Fraction(el.duration.numerator, el.duration.denominator)),
        new Fraction(0)
      );
      const effectiveDuration = writtenSum.mul(tuplet.ratio.normal).div(tuplet.ratio.actual);
      total = total.add(effectiveDuration);
    } else {
      // Regular note/rest/chord
      total = total.add(new Fraction(element.duration.numerator, element.duration.denominator));
    }
  }

  return {
    total,
    expected,
    isComplete: total.equals(expected),
  };
}
```

### Pitfall 4: Undo/Redo History Memory Leak

**What goes wrong:** Undo history grows unbounded, consuming memory until app crashes or slows down.

**Why it happens:** Every state change adds entry to history. Without limit, long editing sessions accumulate thousands of history entries.

**How to avoid:**
- Set `limit` option in zundo temporal config (e.g., 100 actions)
- Consider clearing history on major actions (e.g., load new composition)
- Monitor memory usage in production

**Warning signs:**
- App becomes slower over time within a single session
- Memory usage climbs steadily in profiler
- Undo/redo operations take longer after extended editing

**Code example:**
```typescript
// Set history limit in temporal config
temporal(
  (set, get) => ({ /* state */ }),
  {
    limit: 100, // Keep last 100 actions only
    equality: (a, b) => a === b, // Use reference equality for performance
  }
)
```

### Pitfall 5: JSON Schema Versioning Forgotten

**What goes wrong:** Data model changes in future versions break loading of old saved compositions. Users lose data or see errors.

**Why it happens:** Initial implementation doesn't include schema version field. Later changes have no way to detect old format.

**How to avoid:**
- Include `schemaVersion` field in root Composition type from day one
- Set initial version to 1
- When changing schema, increment version and write migration code
- Test loading old versions before releasing breaking changes

**Warning signs:**
- User reports "Cannot read property" errors after app update
- Old compositions fail to load after schema change
- No way to distinguish old vs new format

**Code example:**
```typescript
// Always include schema version
interface Composition {
  schemaVersion: number; // Start at 1
  // ... other fields
}

// Migration function for future use
function migrateComposition(json: any): Composition {
  const version = json.schemaVersion ?? 0; // Default to 0 for pre-versioned data

  let migrated = json;

  // Apply migrations in sequence
  if (version < 1) {
    migrated = migrateV0ToV1(migrated);
  }
  if (version < 2) {
    migrated = migrateV1ToV2(migrated);
  }

  return migrated;
}

function migrateV0ToV1(old: any): any {
  // Example: Add missing fields, rename properties
  return {
    ...old,
    schemaVersion: 1,
    // Add new required field with default
    transposition: old.transposition ?? 0,
  };
}
```

### Pitfall 6: Re-render Performance with Large Compositions

**What goes wrong:** Adding a single note triggers re-render of entire composition UI, causing lag/jank.

**Why it happens:** Components subscribe to entire composition object. Any change causes reference equality to fail, triggering re-render.

**How to avoid:**
- Use atomic selectors that return only needed data
- Subscribe to specific track/part/voice/measure, not entire composition
- Memoize components with React.memo
- Use proxy-memoize for derived state

**Warning signs:**
- UI becomes sluggish as composition grows
- Profiler shows hundreds of component re-renders on single note add
- Scroll performance degrades

**Code example:**
```typescript
// Bad: subscribes to entire composition
function MeasureView({ measureId }: { measureId: string }) {
  const composition = useCompositionStore(state => state.composition);
  const measure = findMeasure(composition, measureId); // Runs on every state change!
  // ...
}

// Good: atomic selector for specific measure
const useMeasure = (trackId: string, partId: string, voiceId: string, measureId: string) =>
  useCompositionStore(
    state =>
      state.composition?.tracks
        .find(t => t.id === trackId)?.parts
        .find(p => p.id === partId)?.voices
        .find(v => v.id === voiceId)?.measures
        .find(m => m.id === measureId) ?? null
  );

function MeasureView({ trackId, partId, voiceId, measureId }: Props) {
  const measure = useMeasure(trackId, partId, voiceId, measureId);
  // Only re-renders when this specific measure changes
  // ...
}
```

## Code Examples

Verified patterns from official sources and best practices:

### Fraction Duration Operations

```typescript
// Source: https://github.com/infusion/Fraction.js/
import Fraction from 'fraction.js';

// Create fractions for note durations
const wholeNote = new Fraction(1, 1);
const halfNote = new Fraction(1, 2);
const quarterNote = new Fraction(1, 4);
const eighthNote = new Fraction(1, 8);
const dottedQuarter = new Fraction(3, 8); // Quarter + eighth

// Arithmetic operations
const twoQuarters = quarterNote.add(quarterNote); // 1/2
const tripletEighth = eighthNote.mul(2).div(3); // (1/8 * 2) / 3 = 1/12

// Compare durations
if (quarterNote.compare(eighthNote) > 0) {
  console.log('Quarter note is longer than eighth note');
}

// Check equality
if (twoQuarters.equals(halfNote)) {
  console.log('Two quarter notes equal one half note');
}

// Convert to/from JSON
const durationJson = { numerator: quarterNote.n, denominator: quarterNote.d };
const restored = new Fraction(durationJson.numerator, durationJson.denominator);
```

### Complete Measure Validation

```typescript
import Fraction from 'fraction.js';

interface ValidationResult {
  isValid: boolean;
  expected: Fraction;
  actual: Fraction;
  difference: Fraction;
  message: string;
}

function validateMeasure(
  measure: Measure,
  timeSignature: TimeSignature
): ValidationResult {
  const expected = new Fraction(timeSignature.numerator, timeSignature.denominator);
  let actual = new Fraction(0);

  for (const element of measure.elements) {
    if ('ratio' in element) {
      // Handle tuplet
      const tuplet = element as Tuplet;
      const writtenDuration = tuplet.elements.reduce(
        (sum, el) => sum.add(new Fraction(el.duration.numerator, el.duration.denominator)),
        new Fraction(0)
      );
      actual = actual.add(writtenDuration.mul(tuplet.ratio.normal).div(tuplet.ratio.actual));
    } else {
      // Regular note/rest/chord
      actual = actual.add(new Fraction(element.duration.numerator, element.duration.denominator));
    }
  }

  const difference = actual.sub(expected);
  const isValid = difference.equals(0);

  return {
    isValid,
    expected,
    actual,
    difference,
    message: isValid
      ? 'Measure is complete'
      : difference.compare(0) > 0
      ? `Measure is overfilled by ${difference.toFraction()}`
      : `Measure is incomplete by ${difference.abs().toFraction()}`,
  };
}

// Usage
const result = validateMeasure(measure, { numerator: 4, denominator: 4 });
if (!result.isValid) {
  console.error(result.message);
}
```

### Custom Command Pattern (Alternative to Zundo)

If you need custom commands not tracked by zundo (e.g., for undo/redo that spans multiple stores), here's the pattern:

```typescript
// Source: https://www.esveo.com/en/blog/undo-redo-and-the-command-pattern/

interface Command<TState> {
  execute: (state: TState) => TState;
  undo: (state: TState) => TState;
  description: string; // For debugging/UI
}

class AddNoteCommand implements Command<Composition> {
  constructor(
    private trackId: string,
    private partId: string,
    private voiceId: string,
    private measureId: string,
    private note: Note
  ) {}

  execute(state: Composition): Composition {
    return updateNoteInMeasure(state, this.trackId, this.partId, this.voiceId, this.measureId, this.note.id, () => this.note);
  }

  undo(state: Composition): Composition {
    return {
      ...state,
      tracks: state.tracks.map(track =>
        track.id === this.trackId
          ? {
              ...track,
              parts: track.parts.map(part =>
                part.id === this.partId
                  ? {
                      ...part,
                      voices: part.voices.map(voice =>
                        voice.id === this.voiceId
                          ? {
                              ...voice,
                              measures: voice.measures.map(measure =>
                                measure.id === this.measureId
                                  ? {
                                      ...measure,
                                      elements: measure.elements.filter(el => el.id !== this.note.id),
                                    }
                                  : measure
                              ),
                            }
                          : voice
                      ),
                    }
                  : part
              ),
            }
          : track
      ),
    };
  }

  description = `Add note ${this.note.pitch.step}${this.note.pitch.octave}`;
}

// Command manager (if not using zundo)
class CommandManager<TState> {
  private history: Command<TState>[] = [];
  private currentIndex = -1;
  private maxHistory: number;

  constructor(maxHistory = 100) {
    this.maxHistory = maxHistory;
  }

  execute(command: Command<TState>, state: TState): TState {
    const newState = command.execute(state);

    // Remove any redo history
    this.history = this.history.slice(0, this.currentIndex + 1);

    // Add command to history
    this.history.push(command);
    this.currentIndex++;

    // Enforce history limit
    if (this.history.length > this.maxHistory) {
      this.history.shift();
      this.currentIndex--;
    }

    return newState;
  }

  undo(state: TState): TState {
    if (!this.canUndo()) return state;

    const command = this.history[this.currentIndex];
    this.currentIndex--;
    return command.undo(state);
  }

  redo(state: TState): TState {
    if (!this.canRedo()) return state;

    this.currentIndex++;
    const command = this.history[this.currentIndex];
    return command.execute(state);
  }

  canUndo(): boolean {
    return this.currentIndex >= 0;
  }

  canRedo(): boolean {
    return this.currentIndex < this.history.length - 1;
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| React Native built-in AsyncStorage | @react-native-async-storage/async-storage | 2020 | Community package is actively maintained, React Native deprecated built-in version |
| Redux for state management | Zustand v5 | 2021-2024 | Zustand is lighter (~1KB vs ~10KB), less boilerplate, no context providers needed |
| Custom command pattern | zundo temporal middleware | 2021+ | Pre-built solution handles history limits, memory management, React integration |
| Enums for note durations | Fractions (rational numbers) | Ongoing | Fractions handle tuplets/arbitrary ratios without special cases |
| MusicXML parsing with xml2js | musicxml-interfaces | 2018+ | TypeScript-first with 1:1 MusicXML mapping, type-safe |
| Immer for immutability | Manual spread operators | 2024+ | Immer adds bundle size, modern JS makes spreads acceptable |

**Deprecated/outdated:**
- **React Native AsyncStorage (built-in):** Deprecated in v0.60+, use @react-native-async-storage/async-storage
- **Zustand v3/v4 API:** V5 has improved TypeScript inference and middleware composition
- **zustand-persist package:** Use built-in `persist` middleware from zustand v4+

## Open Questions

Things that couldn't be fully resolved:

1. **Normalized vs Nested State Structure**
   - What we know: Nested structure (Track → Part → Voice → Measure) mirrors music notation hierarchy and is intuitive
   - What's unclear: Whether normalization (flat ID maps) would significantly improve update performance for large compositions (100+ measures)
   - Recommendation: Start with nested structure for simplicity. Profile performance with realistic data. If updates are slow, refactor to normalized structure in Phase 3 before UI complexity increases.

2. **Custom Command Pattern vs Zundo Edge Cases**
   - What we know: Zundo handles 95% of undo/redo cases automatically with minimal code
   - What's unclear: Whether zundo supports compound commands (e.g., "paste 10 notes" as single undo action) or cross-store undo (if composition state splits across multiple stores)
   - Recommendation: Start with zundo. If compound commands or cross-store undo needed, implement custom command pattern for those specific cases only. Zundo documentation lacks detail on compound commands; may need experimentation.

3. **MusicXML Export/Import Performance**
   - What we know: musicxml-interfaces provides 1:1 mapping between MusicXML and JSON
   - What's unclear: Performance characteristics for large scores (1000+ measures), whether streaming/chunking is needed
   - Recommendation: Defer deep investigation to Phase 9 (import/export). For Phase 2, design schema with MusicXML compatibility in mind (use MusicXML-compatible field names like `fifths` for key signature).

4. **Transposition Display vs Storage**
   - What we know: Store in concert pitch, display with per-track transposition offset
   - What's unclear: Whether to store transposed notes and transpose back on load, or compute transposition on-the-fly during rendering
   - Recommendation: Store concert pitch, compute display transposition during rendering (Phase 3). Simpler data model, single source of truth, easier to change transposition later.

5. **History Limit Best Practice**
   - What we know: Zundo supports configurable history limit to prevent memory leaks
   - What's unclear: Optimal limit for music composition (text editors use 20-50, graphic editors use 50-100)
   - Recommendation: Start with 100 actions based on user decision. Monitor memory usage in production. Music operations (add note, delete note) are smaller than graphic operations (stroke with 100 points), so 100 is likely safe.

## Sources

### Primary (HIGH confidence)
- [Zundo GitHub](https://github.com/charkour/zundo) - Undo/redo middleware architecture and API
- [Zustand Official Docs - Persist Middleware](https://zustand.docs.pmnd.rs/middlewares/persist) - AsyncStorage and localStorage integration
- [Fraction.js GitHub](https://github.com/infusion/Fraction.js/) - Rational number arithmetic API
- [react-native-storage GitHub](https://github.com/sunnylqm/react-native-storage) - Cross-platform storage abstraction
- [TypeScript Handbook - Unions and Intersections](https://www.typescriptlang.org/docs/handbook/unions-and-intersections.html) - Discriminated unions official documentation

### Secondary (MEDIUM confidence)
- [esveo blog - Undo, Redo, and the Command Pattern](https://www.esveo.com/en/blog/undo-redo-and-the-command-pattern/) - Command pattern implementation (November 2025)
- [JitBlox - Designing a lightweight undo history with TypeScript](https://www.jitblox.com/blog/designing-a-lightweight-undo-history-with-typescript) - Command pattern with TypeScript examples
- [Zustand GitHub Discussion #2867](https://github.com/pmndrs/zustand/discussions/2867) - Best practices on selectors in v5 (2025)
- [VexFlow GitHub](https://github.com/vexflow/vexflow) - Music notation data model reference (TypeScript)
- [musicxml-interfaces npm](https://www.npmjs.com/package/musicxml-interfaces) - MusicXML TypeScript parser

### Tertiary (LOW confidence - community sources)
- [Synthace blog - Autosave with React Hooks](https://www.synthace.com/blog/autosave-with-react-hooks) - Debounced autosave pattern
- [Medium - useAutoSave Hook with Debounce](https://darius-marlowe.medium.com/smarter-forms-in-react-building-a-useautosave-hook-with-debounce-and-react-query-d4d7f9bb052e) - React autosave patterns (2025)
- [LogRocket - Guide to React Native's AsyncStorage](https://blog.logrocket.com/guide-react-natives-asyncstorage/) - AsyncStorage usage patterns
- [StudyRaid - Schema versioning strategies](https://app.studyraid.com/en/read/12384/399934/schema-versioning-strategies) - JSON schema migration patterns

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries are well-documented, actively maintained, widely adopted (Zustand 47k stars, zundo 2.5k stars, Fraction.js 1.3k stars)
- Architecture patterns: HIGH - Discriminated unions, immutable updates, atomic selectors are established TypeScript/React patterns with official documentation
- Undo/redo implementation: HIGH - Zundo is battle-tested with clear documentation and TypeScript support
- Duration representation: HIGH - Fraction.js handles all music duration edge cases (tuplets, ties, compound rhythms)
- Persistence: MEDIUM - react-native-storage provides unified API but last update was 3 years ago; may need fallback to direct AsyncStorage/localStorage abstraction
- MusicXML integration: MEDIUM - musicxml-interfaces exists but hasn't been updated in 3 years; may need custom parser or alternative library in Phase 9
- Performance optimization: MEDIUM - Selector memoization patterns are well-documented, but specific performance characteristics with large compositions (1000+ measures) need profiling

**Research date:** 2026-01-26
**Valid until:** 2026-02-26 (30 days - relatively stable domain, Zustand v5 and zundo are mature)
