---
plan: 02-01
title: Music Type Definitions
completed: 2026-01-27
duration: 3m

subsystem: data-model
tags: [typescript, types, music-notation]

dependency-graph:
  requires: [01-01]
  provides: [Note, Rest, Chord, Duration, Tuplet, Measure, Voice, Part, Track, Composition, TimeSignature, KeySignature]
  affects: [02-02, 02-03, 02-04, 03-01, 03-02]

tech-stack:
  added: []
  patterns: [discriminated-unions, barrel-exports, fraction-based-duration]

key-files:
  created:
    - packages/types/src/music/note.ts
    - packages/types/src/music/duration.ts
    - packages/types/src/music/signature.ts
    - packages/types/src/music/measure.ts
    - packages/types/src/music/voice.ts
    - packages/types/src/music/part.ts
    - packages/types/src/music/track.ts
    - packages/types/src/music/composition.ts
    - packages/types/src/music/index.ts
  modified:
    - packages/types/src/index.ts
    - packages/music-engine/src/index.ts

decisions:
  - id: duration-as-fraction
    choice: numerator/denominator object instead of float or enum
    rationale: Handles tuplets with arbitrary ratios, JSON-serializable, Fraction.js used in music-engine for arithmetic
  - id: discriminated-unions
    choice: type property on Note/Rest/Chord/Tuplet
    rationale: Enables exhaustive switch statements, type narrowing, clear API

metrics:
  tasks: 2
  commits: 2
  duration: 3m
---

# Phase 02 Plan 01: Music Type Definitions Summary

Canonical TypeScript interfaces for music representation: discriminated union Note/Rest/Chord types, fraction-based Duration, Tuplet containers, and Track->Part->Voice->Measure hierarchy with schemaVersion for migrations.

## What Was Built

### Core Music Element Types (note.ts, duration.ts)

**Duration** - Fraction representation for precise timing:
```typescript
interface Duration {
  numerator: number;   // e.g., 1
  denominator: number; // e.g., 4 for quarter note
}
```

**Pitch** - Scientific pitch notation:
```typescript
interface Pitch {
  step: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  octave: number;
  alter?: -2 | -1 | 0 | 1 | 2; // chromatic alteration
}
```

**Note, Rest, Chord** - Discriminated union via `type` property:
```typescript
type NoteElement = Note | Rest | Chord;
// Each has type: 'note' | 'rest' | 'chord'
```

**Tuplet** - Container for arbitrary ratios:
```typescript
interface Tuplet {
  type: 'tuplet';
  ratio: TupletRatio; // { actual: 3, normal: 2 } for triplet
  elements: NoteElement[];
}
```

### Composition Hierarchy Types

**TimeSignature / KeySignature** - Global composition settings:
- TimeSignature: `{ numerator: 4, denominator: 4 }` for 4/4
- KeySignature: `{ fifths: 0, mode: 'major' }` for C major

**Measure** - Contains `MeasureElement = NoteElement | Tuplet`

**Hierarchy:** `Composition -> Track[] -> Part[] -> Voice[] -> Measure[]`

**Composition** - Root type with critical fields:
```typescript
interface Composition {
  schemaVersion: number; // CRITICAL for migrations
  id: string;
  title: string;
  timeSignature: TimeSignature;
  keySignature: KeySignature;
  tracks: Track[];
  createdAt: string;
  updatedAt: string;
}
```

## Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Duration representation | numerator/denominator fraction | Handles tuplets, JSON-serializable, no floating-point errors |
| Type discrimination | `type` property on each element | Exhaustive switching, TypeScript narrowing |
| Schema versioning | schemaVersion: number from day 1 | Enables future data migrations |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed music-engine type error from Note signature change**
- **Found during:** Task 2 verification
- **Issue:** music-engine/src/index.ts had placeholder code using old Note interface `{ pitch: string, duration: number }`
- **Fix:** Updated createNote function to use new `Note`, `Pitch`, `Duration` types
- **Files modified:** packages/music-engine/src/index.ts
- **Commit:** 20b5491

## Verification Results

All checks passed:
- `pnpm --filter types type-check` - PASS
- `pnpm --filter types lint` - PASS
- `pnpm --filter music-engine type-check` - PASS
- NoteElement union discriminated by `type` property - VERIFIED
- Composition.schemaVersion exists - VERIFIED
- Barrel exports working - VERIFIED

## Commits

| Hash | Message |
|------|---------|
| f0d11cd | feat(02-01): add core music element types |
| 20b5491 | feat(02-01): add composition hierarchy and barrel exports |

## Next Phase Readiness

Ready for:
- **02-02**: Zustand store implementation can import types
- **02-03**: Undo/redo can use Composition type
- **02-04**: Persistence can serialize/deserialize types

No blockers.
