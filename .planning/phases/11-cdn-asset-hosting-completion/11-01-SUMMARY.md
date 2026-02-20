# Plan 11-01 Summary: Mirror VCSL & DrumMachine to R2

## Status: COMPLETE

## What was built
Mirror scripts and R2 URL constants for VCSL and DrumMachine frontend audio samples.

## Key files
### Created
- `scripts/mirror-vcsl-to-r2.sh` — Downloads 11 VCSL instruments + samples from smpldsnds.github.io, uploads to R2 under `vcsl/` prefix
- `scripts/mirror-drums-to-r2.sh` — Downloads TR-808 drum machine (116 samples x 2 formats) from smpldsnds.github.io, uploads to R2 under `drum-machines/TR-808/`

### Modified
- `packages/audio-bridge/src/audioConfig.ts` — Added `R2_VCSL_URL` and `R2_DRUM_MACHINE_URL` constants

## Upload results
- **VCSL**: 306 files (11 instruments, 0 failures)
- **DrumMachine TR-808**: 233 files (116 samples x 2 formats + dm.json, 0 failures)

## Decisions
- Used `%23` encoding for `#` characters in R2 keys (smplr's `loadAudioBuffer` replaces `#` with `%23` before fetch; R2 does not URL-decode `%23`)
- Fixed bash 3 compatibility (macOS default) — replaced `mapfile` with `while read` loops
- SFZ files are text format (not websfz JSON as initially assumed) — `sed` parsing works correctly

## Self-Check: PASSED
- `curl` spot-checks: dm.json, sfz_files.json, harpsichord sharp sample all return 200 from R2
- Scripts pass `bash -n` syntax check
- `audio-bridge` builds with new constants
