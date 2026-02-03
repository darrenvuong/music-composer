---
phase: 08-instruments-sound-library
plan: 02
subsystem: audio
tags: [howler, sound-effects, audio-playback]

dependency-graph:
  requires: [01-01]
  provides: [sound-effect-loading, sound-effect-playback]
  affects: [08-03, 08-04]

tech-stack:
  added: [howler]
  patterns: [singleton-loader, lazy-loading, in-progress-deduplication]

file-tracking:
  key-files:
    created:
      - packages/audio-bridge/src/types.ts
      - packages/audio-bridge/src/soundEffectLoader.ts
    modified:
      - packages/audio-bridge/package.json
      - packages/audio-bridge/src/index.ts

decisions:
  - id: howler-for-effects
    choice: "Howler.js for sound effect playback"
    rationale: "Simpler API than Web Audio for one-shot audio, built-in looping, fade, volume control"
  - id: singleton-pattern
    choice: "Singleton SoundEffectLoader matching InstrumentLoader pattern"
    rationale: "Consistent API, shared caching, familiar pattern for codebase"

metrics:
  duration: 2min
  completed: 2026-02-03
---

# Phase 08 Plan 02: Howler.js Sound Effect Loader Summary

**One-liner:** SoundEffectLoader singleton using Howler.js for one-shot and looping audio effects with caching and preview support.

## What Was Built

### SoundEffectLoader Class (`packages/audio-bridge/src/soundEffectLoader.ts`)

A singleton class for lazy-loading and playing sound effects from URLs:

```typescript
import { soundEffectLoader } from 'audio-bridge';

// Load a sound effect
await soundEffectLoader.load('helicopter', '/sounds/helicopter.mp3', { loop: true });

// Play with options
soundEffectLoader.play('helicopter', { volume: 0.8, fadeIn: 500 });

// Control playback
soundEffectLoader.setVolume('helicopter', 0.5);
soundEffectLoader.fadeOut('helicopter', 1000);
soundEffectLoader.stop('helicopter');

// Preview for browsers (auto-stops previous)
soundEffectLoader.playPreview('rain');

// Query state
soundEffectLoader.isLoaded('helicopter'); // true
soundEffectLoader.isLoading('thunder'); // false
```

### Type Definitions (`packages/audio-bridge/src/types.ts`)

```typescript
interface SoundEffect {
  howl: Howl;       // Howler.js instance
  isLoaded: boolean;
  loop: boolean;
}

interface SoundEffectLoadOptions {
  loop?: boolean;   // Default: false
  volume?: number;  // Default: 1
}

interface SoundEffectPlayOptions {
  volume?: number;
  fadeIn?: number;  // Milliseconds
}
```

## Key Implementation Details

1. **Caching**: Effects cached by effectId, returns cached on subsequent calls
2. **In-progress deduplication**: Concurrent loads return same Promise
3. **Preview mode**: `playPreview()` stops previous preview automatically
4. **Volume clamping**: `setVolume()` clamps to 0-1 range
5. **Cleanup**: `clearAll()` unloads all Howl instances

## Dependencies Added

- `howler@^2.2.4` - Audio playback library
- `@types/howler@^2.2.12` - TypeScript definitions

## Commits

| Hash | Type | Description |
|------|------|-------------|
| ead6c8c | chore | Install howler.js and types |
| 28749fe | feat | Add SoundEffect type definitions |
| 24a0de2 | feat | Create SoundEffectLoader class |
| 3099077 | feat | Export from audio-bridge package |

## Deviations from Plan

None - plan executed exactly as written.

## Next Phase Readiness

Ready for:
- **08-03**: Sound effect registry (defines available effects)
- **08-04**: Integration with composition playback
