---
created: 2026-02-15T13:10
title: Build audio verification tool
area: testing
files:
  - packages/audio-bridge/src/stemExport.ts
  - packages/music-engine/src/store/compositionStore.ts
---

## Problem

There's no way to programmatically verify that audio output matches the composition data model. During verification, audio quality (correct pitches, timing, tempo) can only be checked by a human listening. This blocks automated testing of the playback and export pipeline.

The app already has stem export (OfflineAudioContext -> WAV) and a structured composition JSON — the missing piece is a tool that compares the two.

## Solution

Build a lightweight Python script (`tools/audio-verify.py`) using librosa that:

1. Takes a WAV file (from stem export) + composition JSON as input
2. Verifies:
   - **Pitch accuracy**: librosa pitch detection vs expected MIDI notes from composition
   - **Note onset timing**: onset detection vs scheduled beat positions
   - **Tempo**: beat tracking vs expected BPM
   - **Duration**: total audio length vs expected composition length
   - **Clipping detection**: check for samples at max amplitude
3. Reports pass/fail per check with tolerance thresholds
4. Outputs structured results (JSON) for CI integration

Should be the **first plan in Phase 11** (Testing & Benchmarks) since it provides the foundation for all subsequent audio quality benchmarks.
