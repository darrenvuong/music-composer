# Phase 12: Backend Multi-Instrument Rendering - Research

**Researched:** 2026-02-22
**Domain:** Backend audio rendering, SFZ/SF2 synthesis, multi-track MIDI, audio mixing
**Confidence:** HIGH (codebase verified, tools confirmed, architecture validated)

## Summary

The backend currently renders ALL tracks as piano using `sfizz_render` + Salamander Grand Piano SFZ. To support multi-instrument rendering, the system needs three major changes: (1) the MIDI exporter must produce separate tracks per instrument, (2) the export pipeline must render each track independently with its correct SFZ/SF2 instrument, and (3) the rendered WAV stems must be mixed into a final output.

Two rendering engines already exist in the codebase: `sfizz_render` (native CLI, high-quality SFZ rendering) and `js-synthesizer` (FluidSynth WASM, SF2 rendering). The architecture should use sfizz for SFZ-based instruments (piano, VCSL percussion) and FluidSynth for GM SF2 instruments (strings, brass, woodwinds, synths, FX). FluidSynth already supports MIDI program change per channel, making it ideal for GM instruments.

A critical finding: VCSL does NOT contain orchestral strings, brass, or woodwinds. The frontend already knows this -- the `INSTRUMENTS` registry uses `soundfontLibrary: 'gm'` for violin, cello, trumpet, flute, etc. The phase description's "VCSL SFZ for orchestral instruments" is incorrect. VCSL only has percussion, keyboards, harps, saxophones, recorders, and organs. The VSCO 2 Community Edition (different project, CC0 license) has orchestral SFZ instruments but would require sourcing, testing, and significant additional work. The pragmatic approach is to use FluidR3 GM SF2 (~141 MB) for all GM instruments on the backend, matching the frontend's existing library assignment.

**Primary recommendation:** Render SFZ instruments (piano, VCSL percussion) via sfizz_render per-track, render all GM instruments via FluidSynth + FluidR3 SF2 with MIDI program changes, mix WAV stems with ffmpeg.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| sfizz_render | (built from source) | High-quality SFZ rendering (piano, VCSL) | Already in Docker, 48kHz/24-bit, `--track` flag for per-track rendering |
| js-synthesizer | ^1.11.0 | FluidSynth WASM for SF2 instruments | Already a dependency in audio-renderer, supports `midiProgramChange` per channel |
| FluidR3 GM SF2 | (single file ~141 MB) | General MIDI soundfont for 128 GM instruments | Free (CC license), high quality, widely used, single file covers all GM instruments |
| ffmpeg | (system) | WAV stem mixing, reverb, normalization | Already in Docker, `amix` filter handles multi-input mixing |
| @tonejs/midi | (existing) | Multi-track MIDI generation | Already used by midi-exporter, supports `track.channel` and `track.instrument.number` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Salamander Grand Piano SFZ | V3 | High-quality piano rendering | Piano tracks (already on R2, 708 MiB) |
| VCSL SFZ (raw WAV) | master branch | Percussion SFZ rendering | Timpani, xylophone, vibraphone, etc. -- backend needs WAV format (not OGG) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| FluidR3 GM SF2 | VSCO-2-CE SFZ for orchestra | Higher quality for ~8 core instruments but ~3 GB download, only covers a fraction of the 128 GM instruments, significant sourcing effort |
| sfizz for everything | FluidSynth for GM subset | sfizz requires individual SFZ+WAV per instrument; FluidR3 covers all 128 GM instruments in one 141 MB file |
| Per-track sfizz_render | Single FluidSynth render with program changes | FluidSynth can handle multi-channel MIDI with program changes in one pass, more efficient for GM-only compositions |

**Installation:**
```bash
# FluidR3 GM SF2 - download and upload to R2
# No new npm packages needed - js-synthesizer and sfizz already available
```

## Architecture Patterns

### Recommended Rendering Pipeline
```
Composition (with tracks[].instrumentId)
    |
    v
compositionToMultiTrackMidi()  -- NEW: one MIDI track per composition track
    |
    v
For each track:
    |
    +-- SFZ instrument (piano, VCSL percussion)?
    |       --> sfizz_render --track N --sfz /path/to/instrument.sfz
    |       --> produces WAV stem
    |
    +-- GM instrument (strings, brass, woodwinds, synths, FX)?
    |       --> FluidSynth + FluidR3 SF2 + midiProgramChange
    |       --> produces WAV stem
    |
    v
Apply per-instrument gain normalization to each stem
    |
    v
ffmpeg amix: merge all WAV stems into single stereo WAV
    |
    v
Apply reverb (existing applyReverbToWav)
    |
    v
Peak normalize (existing peakNormalizeWav)
    |
    v
Convert to MP3 if requested
```

### Pattern 1: Multi-Track MIDI Generation
**What:** Extend `compositionToMidi()` to produce one MIDI track per composition track, with correct channel and program assignments.
**When to use:** Backend rendering (new function; existing single-track function preserved for MIDI file export).

Current code (midi-exporter/MidiExporter.ts lines 386-464):
```typescript
// CURRENT: All tracks merged into one MIDI track
if (composition.tracks.length > 0) {
    const noteTrack = midi.addTrack();
    noteTrack.name = composition.tracks[0]?.name ?? 'Piano';
    const noteEvents = extractNotes(composition.tracks, composition.timeSignature);
    // ... all notes go to same track
}
```

Required change:
```typescript
// NEW: One MIDI track per composition track
for (let i = 0; i < composition.tracks.length; i++) {
    const track = composition.tracks[i];
    const midiTrack = midi.addTrack();
    midiTrack.name = track.name;
    midiTrack.channel = i; // Channel 0-15 (MIDI limit: 16 channels)
    // Set GM program number for FluidSynth rendering
    midiTrack.instrument.number = instrumentIdToGMProgram(track.instrumentId);
    // Extract notes for THIS track only
    const noteEvents = extractNotesForTrack(track, composition.timeSignature);
    // ... add to this specific track
}
```

### Pattern 2: Instrument-to-Renderer Mapping
**What:** Map each instrumentId to its rendering strategy (SFZ path or GM program number).
**When to use:** Export pipeline deciding how to render each track.

```typescript
// In audio-renderer, new file: instrumentMapping.ts
interface BackendInstrumentMapping {
    renderer: 'sfizz' | 'fluidsynth';
    // sfizz: path to .sfz file relative to soundfonts dir
    sfzPath?: string;
    // fluidsynth: GM program number (0-127)
    gmProgram?: number;
    // Gain multiplier for level normalization
    gain: number;
}

const BACKEND_INSTRUMENT_MAP: Record<string, BackendInstrumentMapping> = {
    // SFZ instruments (high-quality dedicated samples)
    'piano': { renderer: 'sfizz', sfzPath: 'SalamanderGrandPiano/SalamanderGrandPiano.sfz', gain: 1.0 },
    'timpani': { renderer: 'sfizz', sfzPath: 'VCSL/Timpani.sfz', gain: 1.0 },
    // ...other VCSL instruments

    // GM instruments (FluidSynth + FluidR3)
    'violin': { renderer: 'fluidsynth', gmProgram: 40, gain: 16.73 },
    'flute': { renderer: 'fluidsynth', gmProgram: 73, gain: 14.18 },
    'trumpet': { renderer: 'fluidsynth', gmProgram: 56, gain: 5.03 },
    // ...128 GM instruments
};
```

### Pattern 3: WAV Stem Mixing with ffmpeg
**What:** Combine multiple WAV stems into a single stereo WAV using ffmpeg's `amix` filter.
**When to use:** After all per-track WAV renders complete.

```typescript
// Mix N WAV stems into one
async function mixWavStems(stems: Buffer[], outputPath: string): Promise<Buffer> {
    // Write each stem to temp file
    // Build ffmpeg command:
    // ffmpeg -i stem1.wav -i stem2.wav ... -filter_complex
    //   "[0:a][1:a]...amix=inputs=N:duration=longest:normalize=0" output.wav
    // normalize=0 prevents amix from auto-normalizing (we do our own)
}
```

### Pattern 4: Gain Normalization Before Mixing
**What:** Apply per-instrument gain from INSTRUMENT_GAIN table to each stem before mixing.
**When to use:** After rendering each track's WAV, before mixing.

The frontend `INSTRUMENT_GAIN` table in `audio-bridge/src/audioConfig.ts` already has calibrated gains for all instruments. The backend needs a copy of these values (or a shared constant) to apply via ffmpeg's `volume` filter or in-buffer scaling before mixing.

### Anti-Patterns to Avoid
- **Rendering all tracks through one sfizz_render call:** sfizz only loads one SFZ at a time. Cannot switch instruments mid-render.
- **Using browser VCSL OGG samples for backend:** sfizz requires WAV format samples. The OGG files on R2 (mirrored from smplr's web format) will NOT work. Must source original WAV+SFZ from VCSL GitHub master branch.
- **Mixing with volume normalization in amix:** ffmpeg's `amix` defaults to `normalize=1` which divides amplitude by N inputs. Use `normalize=0` to preserve our calibrated gain values.
- **Creating per-instrument FluidSynth instances:** FluidSynth supports multiple channels with different programs in one instance. Use `midiProgramChange(channel, program)` per channel, not one synth per instrument.
- **Exceeding MIDI 16-channel limit:** Standard MIDI supports 16 channels. If a composition has >16 tracks, batch them: render channels 0-15, then 0-15 again with remaining tracks. Or use separate MIDI files per track for sfizz (sfizz uses `--track` not channels).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| WAV stem mixing | Custom PCM buffer math | ffmpeg `amix` filter | Handles different lengths, sample rates, overflow |
| GM instrument synthesis | Custom sample player | FluidSynth (js-synthesizer) | Handles looping, envelopes, filters, velocity layers |
| SFZ sample playback | Custom SFZ parser | sfizz_render CLI | Full SFZ v1/v2 spec, regions, velocity switching |
| MIDI file generation | Raw binary MIDI writing | @tonejs/midi | Track, channel, program change, CC support |
| Per-stem gain adjustment | PCM buffer multiplication | ffmpeg `volume` filter | Handles bit depth, clipping, PCM formats |

**Key insight:** The two renderers (sfizz and FluidSynth) already exist in the codebase and handle the hard parts of audio synthesis. The new code is mostly orchestration: routing each track to the right renderer, managing temp files, and mixing results.

## Common Pitfalls

### Pitfall 1: VCSL Backend Samples Must Be WAV, Not OGG
**What goes wrong:** Attempting to use the existing VCSL OGG files on R2 with sfizz_render. sfizz only supports WAV (and FLAC) samples -- not OGG.
**Why it happens:** The Phase 11 VCSL mirror uploaded OGG files for smplr's browser playback. These are the wrong format for backend sfizz rendering.
**How to avoid:** Source VCSL WAV files from the original GitHub repo (master branch has WAV, sfz branch has SFZ patches). Upload as separate R2 entries under `/backend-instruments/vcsl/`.
**Warning signs:** sfizz_render exits silently or produces silence when sample format is wrong.

### Pitfall 2: MIDI Channel Limit (16 max)
**What goes wrong:** Compositions with >16 tracks crash or silently lose tracks.
**Why it happens:** MIDI specification limits channels to 0-15. Channel 9 is reserved for drums in GM.
**How to avoid:** For sfizz rendering, use the `--track` flag (no channel limit since each is rendered separately). For FluidSynth, batch tracks if >15 (excluding drum channel 9). Most compositions will have <16 tracks.
**Warning signs:** Track count > 16 in composition data.

### Pitfall 3: amix Auto-Normalization
**What goes wrong:** Exported audio is too quiet when multiple instruments play.
**Why it happens:** ffmpeg's `amix` filter defaults to `normalize=1`, dividing amplitude by the number of inputs. A 4-track mix would be 1/4 volume.
**How to avoid:** Always use `amix=inputs=N:duration=longest:normalize=0`.
**Warning signs:** Output is unexpectedly quiet compared to single-track renders.

### Pitfall 4: Missing instrumentId Defaults
**What goes wrong:** Tracks without `instrumentId` field crash the renderer.
**Why it happens:** The `instrumentId` field on Track is optional (defaults to undefined in TypeScript). Legacy compositions may not have it set.
**How to avoid:** Default `track.instrumentId` to `'piano'` when undefined, matching the current behavior where everything renders as piano.
**Warning signs:** Type errors or null reference when accessing track.instrumentId.

### Pitfall 5: FluidSynth Render Timing
**What goes wrong:** FluidSynth render produces silence or truncated audio for tracks with late-starting notes.
**Why it happens:** FluidSynth's `addSMFDataToPlayer` + `playPlayer` renders in real-time chunks. If the MIDI starts late (e.g., track 3 enters at measure 17), FluidSynth still must render from the beginning to maintain timing alignment with other stems.
**How to avoid:** All stems must start from tick 0 and render the full duration. Pad stems to match the longest track's duration before mixing.
**Warning signs:** Stems are different lengths; mixing produces timing offset artifacts.

### Pitfall 6: Salamander SFZ Directory Name
**What goes wrong:** sfizz_render can't find the SFZ or samples.
**Why it happens:** The Salamander extract directory is `SalamanderGrandPiano-SFZ+FLAC-V3+20200602` and the SFZ file is `SalamanderGrandPiano-V3+20200602.sfz`. The `+` characters and long name are easy to get wrong.
**How to avoid:** Use `getSalamanderSfzPath()` which already handles this. For new instruments, verify the exact directory name matches the manifest's `extractDir`.
**Warning signs:** "SFZ file not found" errors at render time.

## Code Examples

Verified patterns from existing codebase:

### Current Single-SFZ Render (SfizzRenderer.ts)
```typescript
// Source: packages/audio-renderer/src/SfizzRenderer.ts
const args = [
    `--sfz "${sfzPath}"`,
    `--midi "${midiPath}"`,
    `--wav "${wavPath}"`,
    `-s ${sampleRate}`,
    '--use-eot',
];
const command = `sfizz_render ${args.join(' ')}`;
await execAsync(command, { timeout: 300000 });
```

### Per-Track sfizz Render (NEW)
```typescript
// Render a specific MIDI track with a specific SFZ
const args = [
    `--sfz "${sfzPath}"`,
    `--midi "${midiPath}"`,
    `--wav "${wavPath}"`,
    `-s ${sampleRate}`,
    `-t ${trackNumber}`,  // 1-indexed track selection
    '--use-eot',
];
```

### FluidSynth GM Render (FluidSynthRenderer.ts exists)
```typescript
// Source: packages/audio-renderer/src/FluidSynthRenderer.ts
const synth = new Synthesizer();
synth.init(sampleRate);
const sfBuffer = await fs.readFile(soundfontPath);  // FluidR3_GM.sf2
await synth.loadSFont(sfArrayBuffer);
await synth.addSMFDataToPlayer(midiArrayBuffer);
await synth.playPlayer();
// Render in chunks...
```

### FluidSynth Program Change (NEW)
```typescript
// Set instrument per MIDI channel before loading MIDI
// FluidSynth respects MIDI program change events in the MIDI file
// No explicit programChange call needed IF the MIDI file contains
// correct program change events per track/channel (set by @tonejs/midi)
```

### @tonejs/midi Multi-Track with Instrument
```typescript
// Source: @tonejs/midi Track API
const midiTrack = midi.addTrack();
midiTrack.name = 'Violin';
midiTrack.channel = 1;  // MIDI channel 1
midiTrack.instrument.number = 40;  // GM program 40 = Violin
midiTrack.addNote({ midi: 60, ticks: 0, durationTicks: 480, velocity: 0.6 });
```

### ffmpeg Multi-Input Mix
```typescript
// Mix N WAV stems using ffmpeg amix
const inputs = stems.map((_, i) => `-i "${stemPaths[i]}"`).join(' ');
const filterInputs = stems.map((_, i) => `[${i}:a]`).join('');
const cmd = `ffmpeg -y ${inputs} -filter_complex ` +
    `"${filterInputs}amix=inputs=${stems.length}:duration=longest:normalize=0" ` +
    `"${outputPath}"`;
await execAsync(cmd, { timeout: 300000 });
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| All tracks as piano | Multi-instrument rendering | Phase 12 (planned) | Each track gets correct instrument sound |
| Single MIDI track | Per-composition-track MIDI tracks | Phase 12 (planned) | Enables sfizz --track and FluidSynth per-channel |
| sfizz only | sfizz (SFZ) + FluidSynth (SF2) hybrid | Phase 12 (planned) | Covers all 128+ instruments |
| No gain normalization (backend) | Per-instrument gain (matching frontend) | Phase 12 (planned) | Balanced levels across instruments |

**Deprecated/outdated:**
- Single-SFZ-for-everything rendering: Current approach, being replaced
- Direct Salamander path in exportService: Will need instrument mapping layer

## Key Codebase Facts

### Current Export Pipeline (exportService.ts)
1. `compositionToMidi(composition)` -- produces single-track MIDI
2. `renderMidiWithSfizz(midiBuffer, { sfzPath: salamanderPath })` -- renders with piano SFZ
3. `applyReverbToWav(wavBuffer)` -- adds reverb
4. `peakNormalizeWav(wavBuffer)` -- normalizes levels
5. `convertWavToMp3(wavBuffer)` -- optional MP3 conversion

### MIDI Exporter Problem
`compositionToMidi()` in `midi-exporter/MidiExporter.ts` (line 391) calls `extractNotes(composition.tracks, ...)` which iterates ALL tracks and dumps notes into ONE MIDI track. The `extractNotes` function has no concept of per-track output. This must be refactored to produce per-track MIDI.

### Instrument Registry Split
- `music-engine/instruments/registry.ts`: InstrumentDefinition with `soundfontId` and `soundfontLibrary` ('vcsl' | 'gm')
- `audio-bridge/instrumentLoader.ts`: Frontend loading (SplendidGrandPiano, Versilian VCSL, Soundfont GM)
- `audio-bridge/audioConfig.ts`: `INSTRUMENT_GAIN` table and `getInstrumentGain()` function

### Backend Instrument Manifest (instruments.json)
Currently has only Salamander. Phase 12 adds:
- VCSL SFZ+WAV archives (for backend sfizz rendering, different from frontend OGG)
- FluidR3 GM SF2 (~141 MB)

### Docker Environment
The Dockerfile already installs sfizz_render, ffmpeg, Node.js 20, pnpm. No new system dependencies needed. FluidSynth runs via js-synthesizer WASM (no native libfluidsynth needed).

### VCSL Reality Check
VCSL (frontend) has 11 instruments in `VCSL_MAP`:
- Percussion: timpani, xylophone, glockenspiel, vibraphone, marimba, tubular-bells
- Other: harp, tenor-saxophone, recorder, harpsichord, pipe-organ

VCSL does NOT have: violin, viola, cello, contrabass, trumpet, trombone, tuba, french-horn, flute, oboe, clarinet, bassoon.

These orchestral instruments use `soundfontLibrary: 'gm'` in the instrument registry and are rendered via browser-based GM soundfonts on the frontend.

### Frontend Instrument Count
The `INSTRUMENTS` registry has ~30 defined instruments. The `SOUNDFONT_MAP` in instrumentLoader.ts maps all 128 GM instruments. Realistically, most compositions use a subset of ~20-30 common instruments.

## Open Questions

1. **VCSL SFZ+WAV for Backend: Size and Sourcing**
   - What we know: VCSL master branch has WAV files. The sfz branch has SFZ patches. Frontend uses OGG (web) format from smplr's GitHub Pages mirror.
   - What's unclear: Exact size of VCSL WAV archives for the 11 instruments we need. Whether the raw SFZ files from GitHub work directly with sfizz_render or need path adjustments.
   - Recommendation: Clone VCSL repo, extract just the 11 instruments we use, create tar.gz archives, test with sfizz_render locally before uploading to R2. Expect ~50-200 MB total for 11 instruments at 20-75 MB each.

2. **FluidR3 GM SF2 Source**
   - What we know: FluidR3_GM.sf2 is ~141 MB, free, widely available. Multiple download sources exist (SourceForge, polyphone.io, GitHub).
   - What's unclear: Best source for a verified, canonical copy. License compatibility verification.
   - Recommendation: Download from SourceForge (most downloaded), verify file integrity, upload to R2 under `/backend-instruments/FluidR3_GM.sf2`.

3. **Drum Kit Rendering**
   - What we know: Frontend uses smplr DrumMachine (TR-808 samples). Backend has no drum rendering.
   - What's unclear: How to render drum-kit tracks on backend. FluidSynth supports GM drums on channel 9 (program 0). TR-808 sounds differ from GM percussion.
   - Recommendation: Use FluidSynth GM drums (channel 9) for backend. The quality difference between TR-808 and GM drums is an acceptable tradeoff. If users want exact TR-808, that's a future enhancement.

4. **Composition with >16 Tracks**
   - What we know: MIDI has 16-channel limit. sfizz --track has no limit (renders one track at a time from multi-track MIDI).
   - What's unclear: Whether any compositions will exceed 16 tracks. The UI may already limit this.
   - Recommendation: For sfizz instruments, use --track (no limit). For FluidSynth, batch into multiple renders if needed. Add a warning/limit in the export pipeline.

5. **Per-Track Expression Events**
   - What we know: Current MIDI exporter puts pedal, volume, and hairpin CC events on a single track. With multi-track, these need to be associated with specific tracks.
   - What's unclear: Current data model ties pedalEvents, volumeEvents, hairpinEvents to the composition level, not per-track.
   - Recommendation: For Phase 12, apply global expression events to all tracks (same as current). Per-track expression is a future enhancement.

## Sources

### Primary (HIGH confidence)
- `packages/audio-renderer/src/SfizzRenderer.ts` -- sfizz_render CLI usage with --track flag confirmed
- `packages/audio-renderer/src/FluidSynthRenderer.ts` -- js-synthesizer rendering pipeline, confirmed working
- `packages/audio-bridge/src/instrumentLoader.ts` -- VCSL_MAP (11 instruments), SOUNDFONT_MAP (128 GM)
- `packages/music-engine/src/instruments/registry.ts` -- 30+ instruments with soundfontLibrary assignments
- `packages/midi-exporter/src/MidiExporter.ts` -- current single-track MIDI generation
- `apps/backend/instruments.json` -- manifest system from Phase 11
- `apps/backend/src/services/exportService.ts` -- current export pipeline
- `packages/audio-bridge/src/audioConfig.ts` -- INSTRUMENT_GAIN table, R2 URLs
- [sfizz-render GitHub](https://github.com/sfztools/sfizz-render) -- `--track` flag confirmed, single SFZ per render
- js-synthesizer `Synthesizer.d.ts` -- `midiProgramChange(chan, prognum)` confirmed

### Secondary (MEDIUM confidence)
- [VCSL GitHub](https://github.com/sgossner/VCSL) -- CC0 license, WAV+SFZ available on master/sfz branches
- [VSCO-2-CE GitHub](https://github.com/sgossner/VSCO-2-CE) -- Orchestral SFZ, CC0, ~3GB (alternative, not recommended for Phase 12)
- [FluidR3 GM SF2](https://member.keymusician.com/Member/FluidR3_GM/) -- Free, ~141 MB uncompressed
- [Versilian Studios VCSL page](https://versilian-studios.com/vcsl/) -- 5 GB total, 20-75 MB per instrument

### Tertiary (LOW confidence)
- FluidR3 GM exact file size varies by source (92 MB compressed to ~141 MB uncompressed) -- verify after download

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- all libraries already in codebase, APIs verified via source code
- Architecture: HIGH -- sfizz --track flag confirmed, FluidSynth program change confirmed, ffmpeg amix well-documented
- Pitfalls: HIGH -- verified by reading existing code (VCSL OGG vs WAV, MIDI channel limits, amix normalization)
- VCSL instrument availability: HIGH -- verified via sfz_files.json (287 entries, no orchestral strings/brass/woodwinds)
- FluidR3 sourcing: MEDIUM -- multiple sources identified but exact download/verification process untested

**Research date:** 2026-02-22
**Valid until:** 2026-03-22 (stable domain, libraries not changing rapidly)
