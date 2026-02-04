---
phase: 08-instruments-sound-library
plan: 08
subsystem: ui
tags: [integration, verification, instrument-browser, sound-effects]

# Dependency graph
requires:
  - phase: 08-06
    provides: InstrumentBrowser with tabbed UI
  - phase: 08-07
    provides: SoundEffectPicker with categories and preview
provides:
  - TrackPanel uses InstrumentBrowser for instrument selection
  - Complete instrument and sound effects system verified end-to-end

# Summary

## What was done
- Updated TrackPanel to use InstrumentBrowser instead of InstrumentPicker (commit 61dcd90)
- Fixed VCSL instrument mapping — VCSL only has percussion, not orchestral (commit c5a54ee)
- Rewrote sound effects from Howler.js to GM soundfonts (commit c5a54ee)
- Added library labels (GM/VCSL/HQ) to InstrumentBrowser (commit c5a54ee)
- Expanded multi-track demo to 5 instruments for E2E testing (commit c5a54ee)
- Removed howler dependency, cleaned up placeholder audio files (commit c5a54ee)
- Wired soundEffectLoader.setAudioContext() in notePlayer initialization (commit c5a54ee)
- Added initAudio() call in SoundEffectPicker for AudioContext readiness (commit c5a54ee)

## What was verified (human)
- Instruments tab shows instruments with library labels (GM/VCSL/HQ)
- Family filters and search work correctly
- Instrument preview loads and plays
- Sound Effects tab shows 11 effects across 3 categories
- Sound effect preview loads GM soundfont and plays
- Multi-track demo loads 5 instruments and plays together
- Build passes, dev server runs without errors

## Deviations from plan
- VCSL only supports percussion instruments, not full orchestra as originally planned
- Strings/woodwinds/brass use GM instead of VCSL
- VCSL/GM toggle removed from InstrumentBrowser (no longer meaningful — instruments use fixed libraries)
- Sound effects rewritten from Howler.js + audio files to GM soundfont instruments
- Library labels added to distinguish instrument sources

## Key decisions
- VCSL for percussion only (timpani, xylophone, glockenspiel, vibraphone, marimba, tubular-bells)
- GM for strings, woodwinds, brass (all orchestral)
- SplendidGrandPiano for piano (HQ)
- Sound effects are GM instruments triggered by MIDI note (no separate audio files needed)
- Howler.js fully removed from project

## Duration
- Plan execution: ~3 min (Task 1-2 from prior session)
- Bug fixes and sound effect rewrite: ~30 min (this session)
- Human verification: approved
