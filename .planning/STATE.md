# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2025-01-25)

**Core value:** Anyone can create music they can hear and share — the app transforms any input (notation, humming, tapping) into playable sheet music with real instrumental sounds.
**Current focus:** Phase 4 - Notation Expression

## Current Position

Phase: 4 of 10 (Notation Expression)
Plan: 0 of TBD in current phase
Status: Ready to plan
Last activity: 2026-01-28 — Completed Phase 3 verification (03-09-PLAN.md)

Progress: [█████░░░░░] 56%

## Performance Metrics

**Velocity:**
- Total plans completed: 14
- Average duration: 3.4 min
- Total execution time: 0.78 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-project-foundation-setup | 1 | 7min | 7min |
| 02-music-data-model-state | 4 | 16min | 4min |
| 03-basic-notation-editing | 9 | 36min | 4min |

**Recent Trend:**
- Last 5 plans: 03-05 (3min), 03-06 (2min), 03-07 (3min), 03-08 (3min), 03-09 (15min)
- Trend: Verification took longer due to debugging dotted notes

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

**From PROJECT.md:**
- All three platforms for v1: Cross-platform approach keeps codebase manageable
- Audio export free, MIDI/PDF paid: Everyday users get shareable output, professionals pay for workflow features
- Humming + tapping for v1 creative inputs: Most accessible methods that don't require musical knowledge
- Lightweight on-device audio, HQ server rendering: Start with simple piano on-device for instant feedback

**From Phase 01 execution:**
- Turborepo 2.x 'tasks' field instead of 'pipeline' (breaking change requirement)
- ESLint legacy format (.eslintrc.js) for Expo SDK 52 compatibility
- Hoisted node_modules for React Native compatibility (node-linker=hoisted)
- Workspace protocol for cross-package dependencies (workspace:*)

**From Phase 02 execution:**
- Duration as numerator/denominator fraction (handles tuplets, JSON-serializable)
- Discriminated unions with `type` property for Note/Rest/Chord/Tuplet
- schemaVersion: number in Composition from day 1 for migrations
- Fraction.js bigint-to-number conversion for JSON serialization
- Tuplet effective duration = written * (normal/actual) for ratio handling
- Factory ID generation: timestamp + counter pattern (sufficient for dev)
- Zundo temporal middleware limit 100 actions for undo/redo
- Platform.OS check for cross-platform storage (AsyncStorage vs localStorage)
- Atomic selectors pattern for preventing unnecessary re-renders
- Mock Platform.OS as 'android' in tests to avoid localStorage in node environment

**From Phase 03 execution:**
- Font loading via MusicFontAssets interface for platform flexibility
- VexFlow at workspace root, RN-specific packages in mobile
- Peer dependencies for rendering packages instead of direct deps
- VexFlow Voice uses camelCase (numBeats/beatValue) not snake_case
- Rest position: b/4 for treble, d/3 for bass clef
- Staff line numbering: 0=top line, positive=down, negative=ledger above
- Layout config with defaults pattern for configurable rendering
- Dynamic require for vexflow-react-native-svg with View fallback for web
- First track/part/voice simplified data path for basic editing
- showClef on first measure of each line, time/key sig on first measure only
- Cursor beatPosition as Duration fraction for sub-beat precision
- Spring animation (damping 20, stiffness 300) for cursor X movement
- Content offset 70px first on line, 10px otherwise for cursor positioning
- Six common time signatures for picker (4/4, 3/4, 2/4, 6/8, 2/2, 3/8)
- Keys organized by sharps/flats sections in picker UI
- Separate trigger buttons for toolbar integration pattern
- External cursor ownership - NotationEditor owns cursor via useCursor, passes to ScoreView
- GestureHandlerRootView wrapper required for gesture support in screens
- VexFlow requires explicit Dot modifier for dotted notes (duration string 'd' suffix alone insufficient)

### Pending Todos

None yet.

### Blockers/Concerns

None yet.

## Session Continuity

Last session: 2026-01-28
Stopped at: Completed Phase 3 verification
Resume file: None
