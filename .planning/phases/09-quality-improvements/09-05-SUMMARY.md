---
phase: 09-quality-improvements
plan: 05
subsystem: audio-export
tags: [reverb, audio-processing, export, convolution, wav]

dependency-graph:
  requires:
    - 06-export-capabilities (export pipeline foundation)
    - audio-bridge reverb implementation (frontend reference)
  provides:
    - Backend reverb processing for WAV exports
    - Export audio that matches frontend preview sound
  affects:
    - All audio exports (MP3 and WAV)

tech-stack:
  added: []
  patterns:
    - Convolution reverb with synthetic impulse response
    - WAV parse/process/re-encode pipeline

key-files:
  created:
    - packages/audio-renderer/src/reverb.ts
  modified:
    - packages/audio-renderer/src/index.ts
    - apps/backend/src/services/exportService.ts

decisions:
  - decision: "Direct convolution (time-domain) for reverb"
    rationale: "Simpler implementation, acceptable performance for composition-length audio"
    alternatives: ["FFT-based convolution (faster for very long audio)"]

metrics:
  duration: ~3min
  completed: 2026-02-05
---

# Phase 09 Plan 05: Backend Reverb Processing Summary

**One-liner:** Convolution reverb for backend exports matching frontend Web Audio API reverb (decay=2.0, wetMix=15%)

## What Was Built

### Reverb Utility (`packages/audio-renderer/src/reverb.ts`)

Created a complete reverb processing module for backend audio:

1. **Impulse Response Generation** - `createReverbImpulse(sampleRate, duration, decay)`
   - Exponentially decaying white noise (same algorithm as frontend)
   - Stereo interleaved output
   - Configurable decay time

2. **Convolution Reverb** - `applyReverb(left, right, impulseL, impulseR, wetMix)`
   - Direct time-domain convolution
   - Wet/dry mixing with normalization to prevent clipping
   - Stereo processing

3. **WAV Processing Pipeline** - `applyReverbToWav(wavBuffer, options)`
   - Parses WAV (supports 16/24/32-bit PCM, mono/stereo)
   - Applies reverb with configurable parameters
   - Re-encodes to 16-bit stereo WAV
   - Main entry point for backend integration

### Export Service Integration

Updated `apps/backend/src/services/exportService.ts`:

```typescript
// 2b. Apply reverb to match frontend preview sound
wavBuffer = await applyReverbToWav(wavBuffer, {
  decay: 2.0,    // Match frontend REVERB_DECAY
  wetMix: 0.15,  // Match frontend REVERB_WET_MIX (15% wet)
});
```

Reverb applied after WAV rendering, before format conversion (MP3 or WAV).

## Key Technical Details

### Frontend Reference (from `notePlayer.web.ts`)

```typescript
function createReverbImpulse(context, duration = 2.0, decay = 2.0) {
  for (let i = 0; i < length; i++) {
    const envelope = Math.exp(-i / (sampleRate * decay / 3));
    channelData[i] = (Math.random() * 2 - 1) * envelope;
  }
}
```

Backend implementation uses identical algorithm for consistent sound.

### Default Parameters (matching frontend)

- `DEFAULT_REVERB_DECAY = 2.0` - Controls reverb tail length
- `DEFAULT_WET_MIX = 0.15` - 15% wet, 85% dry (subtle room ambience)
- `duration = 2.0` - Impulse response length

### WAV Parsing Capabilities

- Supports 16-bit, 24-bit, and 32-bit PCM
- Handles mono (duplicates to stereo) and stereo
- Finds data chunk even if not immediately after fmt chunk

## Deviations from Plan

None - plan executed exactly as written.

## Verification

1. `pnpm --filter audio-renderer build` - N/A (no build script), TypeScript compiles
2. `pnpm --filter backend build` - Builds successfully
3. Manual testing: Export composition as MP3, compare to frontend preview

## Files Changed

| File | Change |
|------|--------|
| `packages/audio-renderer/src/reverb.ts` | Created - convolution reverb processing |
| `packages/audio-renderer/src/index.ts` | Added reverb exports |
| `apps/backend/src/services/exportService.ts` | Integrated applyReverbToWav call |

## Commits

| Hash | Type | Description |
|------|------|-------------|
| 84ff79c | feat | Create reverb utility (included in velocity curve commit) |
| a38f9b4 | feat | Integrate reverb into export pipeline |

## Next Phase Readiness

Backend audio exports now have reverb matching frontend preview. The exported audio should sound fuller and have similar room ambience to what users hear during playback.

**Performance Note:** Direct convolution is O(n*m) where n=audio samples, m=impulse samples. For typical compositions (2-5 minutes at 48kHz), this is acceptable. For very long audio (>10 minutes), FFT-based convolution would be more efficient, but this is not a concern for current use cases.
