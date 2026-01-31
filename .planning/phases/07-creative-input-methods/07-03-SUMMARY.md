---
phase: 07-creative-input-methods
plan: 03
subsystem: ui
tags: [pitch-detection, web-audio, pitchy, microphone, humming, voice-input]

# Dependency graph
requires:
  - phase: 07-01
    provides: creative-input package with frequencyToPitch, PitchBuffer utilities
provides:
  - usePitchDetection hook for real-time pitch detection
  - HummingRecorder component for voice-based note input
  - Integration with NotationEditor for testing
affects: [08-freemium, mobile-creative-inputs]

# Tech tracking
tech-stack:
  added: [pitchy]
  patterns: [Web Audio API pitch detection, clarity threshold filtering, pitch smoothing buffer]

key-files:
  created:
    - apps/web/src/hooks/usePitchDetection.ts
    - apps/web/src/components/creative/HummingRecorder.tsx
    - apps/web/src/components/creative/HummingRecorder.css
  modified:
    - apps/web/package.json
    - apps/web/src/components/NotationEditor.tsx

key-decisions:
  - "Clarity threshold 0.9 for accepting pitches - filters out noise"
  - "Buffer size 5 for pitch smoothing - balances responsiveness vs stability"
  - "Tuning indicator thresholds: <10 cents = perfect, <25 cents = slight, >25 cents = off"
  - "Reuse handlePianoInput for humming note input - same behavior as keyboard"

patterns-established:
  - "Web Audio API microphone access with specific constraints (no echo cancellation/noise suppression/auto gain)"
  - "requestAnimationFrame loop for continuous pitch analysis"
  - "PitchBuffer from creative-input for smoothing/stability"
  - "Creative input components share onNoteDetected/onNoteInput callback pattern"

# Metrics
duration: 5min
completed: 2026-01-31
---

# Phase 7 Plan 3: Humming Input Summary

**Real-time pitch detection from microphone input using pitchy library and Web Audio API with HummingRecorder UI component**

## Performance

- **Duration:** 5 min
- **Started:** 2026-01-31T09:13:28Z
- **Completed:** 2026-01-31T09:18:43Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments

- Created usePitchDetection hook with pitchy for real-time pitch detection
- Built HummingRecorder component with recording controls and pitch display
- Integrated humming input into NotationEditor with toggle button
- Reused existing note input handler for detected pitches

## Task Commits

Each task was committed atomically:

1. **Task 1: Install pitchy and create usePitchDetection hook** - `fa752b2` (feat)
2. **Task 2: Create HummingRecorder component** - `bfd2434` (feat)
3. **Task 3: Integrate into NotationEditor** - `80895f2` (feat)

## Files Created/Modified

- `apps/web/src/hooks/usePitchDetection.ts` - Hook for real-time pitch detection with recording
- `apps/web/src/components/creative/HummingRecorder.tsx` - Voice input UI component
- `apps/web/src/components/creative/HummingRecorder.css` - Dark theme styling
- `apps/web/package.json` - Added pitchy and creative-input dependencies
- `apps/web/src/components/NotationEditor.tsx` - Added HummingRecorder toggle and integration

## Decisions Made

- **Clarity threshold 0.9:** High threshold filters noise but requires clear voice input
- **Buffer size 5:** Smoothing window balances responsiveness with stability
- **Tuning indicator:** Visual feedback shows how close pitch is to target note
- **Reuse piano input handler:** Humming triggers same note creation as piano keyboard

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Pitch detection tested via dev server verification
- HummingRecorder ready for user testing
- Recording captures pitch sequences for future rhythm quantization
- Mobile platform will need platform-specific audio permissions

---
*Phase: 07-creative-input-methods*
*Completed: 2026-01-31*
