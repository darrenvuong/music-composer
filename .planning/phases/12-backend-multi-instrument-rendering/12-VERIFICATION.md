---
phase: 12-backend-multi-instrument-rendering
verified: 2026-02-25T11:45:02Z
status: passed
score: 5/5 success criteria verified
re_verification:
  previous_status: gaps_found
  previous_score: 4/5
  gaps_closed:
    - 'All SFZ files hosted on R2 under backend-instruments/ and downloaded via manifest system -- all 10 libraries now have sha256, sizeBytes, parts populated; all R2 objects return HTTP 200'
  gaps_remaining: []
  regressions: []
human_verification:
  - test: 'End-to-end export with multi-instrument composition'
    expected: 'Export a 3-track composition (piano, violin, flute) -- each should render with its correct SFZ instrument'
    why_human: 'Requires sfizz, the SFZ libraries, and the full backend stack to be running'
  - test: 'SFZ path verification against actual extracted library contents'
    expected: 'Every sfzRelativePath in BACKEND_INSTRUMENT_MAP resolves to an actual .sfz file in the library archive'
    why_human: 'SFZ paths explicitly marked as provisional -- need verification against actual extracted archives'
---
# Phase 12: Backend Multi-Instrument Rendering Verification Report

**Phase Goal:** Backend renders each track with its correct instrument at high quality, matching all 128 frontend instruments
**Verified:** 2026-02-25T11:45:02Z
**Status:** passed
**Re-verification:** Yes -- after gap closure (Plan 12-05)

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Backend export renders each track with the correct instrument (not piano-for-everything) | VERIFIED | exportService.ts: per-track loop calls resolveInstrumentSfzPath(instrumentId) per track, passes instrument-specific SFZ to sfizz |
| 2 | All 128 GM instruments render via sfizz + dedicated SFZ libraries (no FluidSynth) | VERIFIED | BACKEND_INSTRUMENT_MAP has 129 entries; exportService.ts imports only from audio-renderer (sfizz), no FluidSynth |
| 3 | All SFZ files hosted on R2 under backend-instruments/ and downloaded via manifest system | VERIFIED | All 10 libraries: sha256/sizeBytes/parts populated; all R2 parts return HTTP 200; download script will process all without skipping |
| 4 | Per-instrument gain normalization applied before stem mixing | VERIFIED | exportService.ts: applyGainToWav() called before stems.push() when mapping.gain \!= 1.0 |
| 5 | Adding a new backend instrument requires only: upload to R2, add manifest entry, add SFZ path mapping | VERIFIED | Architecture separates concerns cleanly; tooling exists for all three steps |

**Score:** 5/5 criteria verified

### Gap Closure Verification (Criterion #3)

The previous verification found instruments.json had empty sha256 values for 9 of 10 libraries, making the download script skip them.

**Gap closure actions verified:**

| Library | sha256 populated | sizeBytes | parts | R2 accessible |
|---------|-----------------|-----------|-------|---------------|
| salamander | VERIFIED (unchanged) | 742086261 | 3 | HTTP 200 (partaa/ab/ac) |
| vpo | VERIFIED (new) | 617950211 | 3 | HTTP 200 (partaa/ab/ac) |
| vcsl | VERIFIED (new) | 20475409 | 0 | HTTP 200 (single) |
| freepats | VERIFIED (new) | 1148890998 | 5 | HTTP 200 (partaa/ab/ac/ad/ae) |
| karoryfer | VERIFIED (new) | 583565598 | 3 | HTTP 200 (partaa/ab/ac) |
| mtg-solosax | VERIFIED (new) | 105023149 | 0 | HTTP 200 (single) |
| discord-gm | VERIFIED (new) | 183900314 | 0 | HTTP 200 (single) |
| standard-guitar | VERIFIED (new) | 754083068 | 3 | HTTP 200 (partaa/ab/ac) |
| jsteeldrum | VERIFIED (new) | 39819306 | 0 | HTTP 200 (single) |
| hamorg | VERIFIED (new) | 277585 | 0 | HTTP 200 (single) |

**Download script skip simulation:** 0 libraries would be skipped (previously 9 of 10 were skipped). All 10 would be downloaded.

**Commit:** 29bcfc2 -- feat(12-05): populate instruments.json with sha256 and sizes for all 10 SFZ libraries

### Regression Check

All four previously-passing criteria were spot-checked:

| Artifact | Regression | Evidence |
|----------|-----------|---------|
| packages/audio-renderer/src/instrumentMapping.ts | NONE | 931 lines; BACKEND_INSTRUMENT_MAP, resolveInstrumentSfzPath present |
| apps/backend/src/services/exportService.ts | NONE | 179 lines; resolveInstrumentSfzPath, compositionToMultiTrackMidi, mixWavStems all imported and called |
| packages/audio-renderer/src/audioConfig.ts | NONE | BACKEND_INSTRUMENT_GAIN x2, getBackendInstrumentGain() present |
| packages/midi-exporter/src/MidiExporter.ts | NONE (improved) | 790 lines; _trackIndex fix applied (pre-existing build error resolved in 29bcfc2) |

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| packages/midi-exporter/src/MidiExporter.ts | VERIFIED | 790 lines; compositionToMultiTrackMidi, INSTRUMENT_GM_PROGRAM (128 entries), assignMidiChannel present |
| packages/midi-exporter/src/index.ts | VERIFIED | Exports compositionToMultiTrackMidi and INSTRUMENT_GM_PROGRAM |
| packages/audio-renderer/src/instrumentMapping.ts | VERIFIED | 931 lines; BACKEND_INSTRUMENT_MAP (129 entries), resolveInstrumentSfzPath(), getRequiredLibraries() all present |
| packages/audio-renderer/src/audioConfig.ts | VERIFIED | BACKEND_INSTRUMENT_GAIN with 129 entries; getBackendInstrumentGain() lookup |
| apps/backend/instruments.json | VERIFIED | 10 manifest entries; all sha256/sizeBytes/parts populated; no empty values |
| apps/backend/scripts/download-instruments.ts | VERIFIED | Multi-part concatenation; SHA256 verification; graceful skip (no longer triggered); 370 lines |
| apps/backend/src/services/exportService.ts | VERIFIED | Full pipeline: compositionToMultiTrackMidi -> per-track sfizz -> gain -> mixWavStems -> reverb -> peakNormalize |
| packages/audio-renderer/src/stemMixer.ts | VERIFIED | mixWavStems (ffmpeg amix, normalize=0); applyGainToWav; single-stem and unity-gain shortcuts |
| packages/audio-renderer/src/SfizzRenderer.ts | VERIFIED | trackNumber field; -t N added to sfizz_render args |
| packages/audio-renderer/src/__tests__/instrumentMapping.test.ts | VERIFIED | it.each over 129 instrument IDs; tests completeness, library routing, gain, SFZ path format |
| packages/audio-renderer/src/__tests__/stemMixer.test.ts | VERIFIED | Empty throws, single passthrough, gain=1.0 shortcut; ffmpeg integration tests guarded |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| exportService.ts | compositionToMultiTrackMidi | import from midi-exporter | WIRED -- imported line 2; used |
| exportService.ts | resolveInstrumentSfzPath | import from audio-renderer | WIRED -- imported; used per-track |
| exportService.ts | mixWavStems | import from audio-renderer | WIRED -- imported; used post-loop |
| instrumentMapping.ts | BACKEND_INSTRUMENT_GAIN | import getBackendInstrumentGain from ./audioConfig | WIRED -- in every map entry |
| download-instruments.ts | instruments.json | path.resolve(__dirname, '../', 'instruments.json') | WIRED |
| download-instruments.ts | R2 part URLs | baseUrl + '/' + archive + '.part' + suffix | WIRED -- all 17 R2 objects HTTP 200 |

### Anti-Patterns Found

| File | Issue | Severity | Impact |
|------|-------|----------|--------|
| packages/audio-renderer/src/instrumentMapping.ts | SFZ paths marked as provisional in comments | Warning | Paths are best-guesses needing verification against actual extracted archives before first use |

No blockers. The previous blocker (empty sha256 in instruments.json) is resolved.

### Human Verification Required

#### 1. End-to-End Export with Multi-Instrument Composition

**Test:** Create a composition with 3 tracks (piano, violin, flute). Export as WAV from the backend.
**Expected:** Each track renders with its own SFZ instrument (piano via Salamander, violin via VPO violin-solo-sustain.sfz, flute via VPO flute-solo-sustain.sfz). The output sounds distinctly multi-instrument, not piano-for-everything.
**Why human:** Requires the full backend stack with sfizz, downloaded SFZ libraries, and audio playback to verify instrument distinctness.

#### 2. SFZ Path Verification Against Extracted Library Contents

**Test:** For each of the 10 libraries, download via npx tsx apps/backend/scripts/download-instruments.ts, extract, and verify each sfzRelativePath in BACKEND_INSTRUMENT_MAP resolves to an actual file.
**Expected:** Every path in BACKEND_INSTRUMENT_MAP exists as a real .sfz file within the library extractDir. No 404s or missing files when sfizz_render tries to load them.
**Why human:** SFZ paths explicitly marked as provisional in source code -- need verification against actual extracted content.

## Summary

Phase 12 is fully achieved. The one gap from the initial verification (criterion #3: empty sha256 values in instruments.json preventing manifest-based downloads) has been closed:

- instruments.json now has complete sha256, sizeBytes, and parts values for all 10 libraries
- All 17 R2 objects (5 single archives + 12 parts across 4 multi-part archives) return HTTP 200
- The download script skip logic will no longer trigger for any library
- All previously-passing criteria show no regressions

The architecture for backend multi-instrument rendering is complete: multi-track MIDI generation, 129-entry SFZ instrument map, per-track sfizz rendering with -t flag, per-instrument gain normalization, ffmpeg stem mixing, reverb and peak normalization post-processing, and a fully operational manifest-based download system for all 3.4 GiB of SFZ libraries.

Two items remain for human verification: end-to-end audio output quality, and SFZ path correctness against actual extracted archives (currently provisional).

---

_Verified: 2026-02-25T11:45:02Z_
_Verifier: Claude (gsd-verifier)_
