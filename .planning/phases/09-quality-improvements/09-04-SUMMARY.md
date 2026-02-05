---
phase: 09-quality-improvements
plan: 04
subsystem: audio
tags: [velocity-curve, dynamics, audio-quality]
dependency-graph:
  requires: []
  provides: [velocity-curve-utilities]
  affects: [frontend-playback, backend-export]
tech-stack:
  added: []
  patterns: [velocity-curve-transformation, module-level-configuration]
key-files:
  created:
    - packages/audio-bridge/src/velocityCurve.ts
    - packages/audio-renderer/src/velocityCurve.ts
  modified:
    - packages/audio-bridge/src/notePlayer.web.ts
    - packages/audio-bridge/src/index.ts
    - packages/audio-renderer/src/index.ts
decisions:
  - Square curve as default (empirically musical, x^2 response)
  - Identical algorithm in both packages (diff verified)
  - Module-level configuration via get/setVelocityCurve
metrics:
  duration: 2min
  completed: 2026-02-05
---

# Phase 09 Plan 04: Velocity Curve Mapping Summary

Non-linear velocity curve mapping for more musical dynamics across frontend playback and backend export utilities.

## What Was Built

### Velocity Curve Utility

Created `velocityCurve.ts` in both `audio-bridge` and `audio-renderer` packages with identical implementation:

```typescript
type VelocityCurve = 'linear' | 'square' | 'logarithmic';

function applyVelocityCurve(velocity: number, curve: VelocityCurve = 'square'): number
function getVelocityCurve(): VelocityCurve
function setVelocityCurve(curve: VelocityCurve): void
```

**Curve Types:**
- `linear` - Direct 1:1 mapping (default MIDI behavior)
- `square` - x^2 curve (default, empirically common in synthesizers, feels musical)
- `logarithmic` - Subtle compression at high velocities

### Frontend Integration

Updated `notePlayer.web.ts` to apply velocity curve:
- `playNote()` function - applies curve before sending to instrument
- `playComposition()` scheduler - applies curve for all scheduled notes

## Technical Details

### Algorithm

```typescript
// Normalize to 0-1
const normalized = Math.max(0, Math.min(127, velocity)) / 127;

// Square curve (default)
transformed = normalized * normalized;

// Scale back to 0-127
return Math.round(transformed * 127);
```

**Effect:** With square curve, a velocity of 64 (50%) becomes 32 (25%), making soft notes proportionally softer while loud notes remain loud. This matches how many physical instruments and synthesizers respond to dynamics.

### Module-Level State

Configuration stored in module-level variable, shared across all calls:

```typescript
let currentCurve: VelocityCurve = 'square';
```

This allows runtime configuration without passing curve parameter to every function call.

## Commits

| Hash | Description |
|------|-------------|
| d616754 | feat(09-04): add velocity curve utility to audio-bridge |
| 38d675c | feat(09-04): apply velocity curve in frontend playback |
| 84ff79c | feat(09-04): add velocity curve utility to audio-renderer |

## Deviations from Plan

None - plan executed exactly as written.

## Verification

1. TypeScript compilation - both packages pass `tsc --noEmit` for core files
2. Algorithm consistency - `diff` between both velocityCurve.ts files returns no differences

## Next Phase Readiness

**Ready for:** Manual verification of dynamics feel during playback

**Note:** Backend export velocity curve is available in audio-renderer but not yet applied to MIDI generation. The FluidSynth and Sfizz renderers consume pre-encoded MIDI data, so velocity curve application would need to happen at MIDI export time (midi-exporter package). This is a potential enhancement for a future plan.
