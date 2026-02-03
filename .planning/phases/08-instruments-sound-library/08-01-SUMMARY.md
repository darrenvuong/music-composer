---
phase: 08-instruments-sound-library
plan: 01
subsystem: audio
tags: [instruments, vcsl, soundfont, registry, audio-bridge]

dependency-graph:
  requires: [07.1-multi-track-foundation]
  provides: [vcsl-instruments, gm-variants, dual-library-loader]
  affects: [08-02, 08-03, 08-04]

tech-stack:
  added: []
  patterns: [dual-library-support, vcsl-default, gm-testing]

key-files:
  created: []
  modified:
    - packages/types/src/music/instrument.ts
    - packages/music-engine/src/instruments/registry.ts
    - packages/audio-bridge/src/instrumentLoader.ts

decisions:
  - id: vcsl-default
    choice: "VCSL as default soundfont library for all orchestral instruments"
    rationale: "Higher quality, CC0 licensed, ~20-50MB per instrument"
  - id: gm-testing
    choice: "GM variants with -gm suffix for A/B quality comparison"
    rationale: "Smaller files, faster load times, useful for testing"
  - id: piano-special-case
    choice: "Piano uses SplendidGrandPiano (ignores library parameter)"
    rationale: "Existing high-quality piano implementation, no need to change"
  - id: cache-key-includes-library
    choice: "Cache key format: instrumentId-library"
    rationale: "Allows both VCSL and GM versions to coexist in cache"

metrics:
  duration: 12min
  completed: 2026-02-03
---

# Phase 08 Plan 01: Instrument Registry Expansion Summary

Extended instrument registry with 13 new orchestral instruments using VCSL (high quality, CC0) as default, plus GM variants for A/B testing.

## One-Liner

21 orchestral instruments with VCSL default + 16 GM variants for quality comparison, dual-library InstrumentLoader.

## What Was Built

### 1. InstrumentDefinition Type Extension
Added `soundfontLibrary?: 'vcsl' | 'gm'` field to determine which smplr class loads the instrument.

### 2. New VCSL Instruments (13 added)
**Strings (1):**
- contrabass: bass clef, C1-G4

**Woodwinds (4):**
- piccolo: octave transposing, D4-C7 written
- oboe: Bb3-G6 range
- english-horn: F transposing, E3-C6 written
- bassoon: bass clef, Bb1-Eb5

**Brass (2):**
- french-horn: F transposing, treble clef
- tuba: bass clef, D1-F4

**Pitched Percussion (6):**
- timpani: bass clef, D2-C4
- xylophone: octave transposing, F4-C7 written
- glockenspiel: two-octave transposing, G3-C6 written
- vibraphone: F3-F6
- marimba: grand staff, A2-C7
- tubular-bells: C4-F5

### 3. GM Variants (16)
All main orchestral instruments have `-gm` suffix variants:
- Strings: violin-gm, viola-gm, cello-gm, contrabass-gm
- Woodwinds: flute-gm, oboe-gm, clarinet-gm, bassoon-gm
- Brass: trumpet-gm, french-horn-gm, trombone-gm, tuba-gm
- Percussion: timpani-gm, xylophone-gm, vibraphone-gm, marimba-gm

Skipped GM variants (no exact GM equivalent): piccolo, english-horn, glockenspiel, tubular-bells

### 4. InstrumentLoader Dual Library Support
- Imports `Versilian` class from smplr
- `VCSL_MAP` for Versilian instrument name mappings
- `SOUNDFONT_MAP` extended with all new instruments
- `load(instrumentId, library?)` accepts optional library parameter
- Automatic library detection from `-gm` suffix
- Cache key includes library: `${baseId}-${library}`

### 5. Registry Helper Updates
- `getAllInstruments()` returns VCSL only (excludes GM)
- `getInstrumentsByFamily(family, includeGM?)` excludes GM by default
- `getGMInstruments()` returns GM variants only
- `getAllInstrumentsIncludingGM()` returns complete list

## Commits

| Hash | Description |
|------|-------------|
| 47ae928 | feat(08-01): add soundfontLibrary field to InstrumentDefinition |
| d8203a9 | feat(08-01): add 14 new VCSL instruments to registry |
| e9a3c52 | feat(08-01): add GM variants for A/B quality comparison |
| ac470d4 | feat(08-01): update InstrumentLoader for dual library support |
| 1678818 | feat(08-01): update registry helpers for VCSL/GM separation |

## Deviations from Plan

None - plan executed exactly as written.

## Verification Results

- [x] TypeScript compiles (types, music-engine, audio-bridge)
- [x] `pnpm -F music-engine test` passes (230 tests)
- [x] Registry contains 21 VCSL instruments + 16 GM variants = 37 total
- [x] InstrumentLoader imports Versilian from smplr
- [x] load() method accepts optional library parameter
- [x] getInstrument() returns valid definition for all instrument IDs
- [x] getInstrumentsByFamily() includes new instruments in correct families

## Next Phase Readiness

Ready for:
- 08-02: Sound Effect Loader with Howler.js
- 08-03: Instrument Browser UI
- 08-04: Loading state indicators

No blockers identified.
