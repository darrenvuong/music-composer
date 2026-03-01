# Plan 13-03 Summary: Performance Benchmarks

## Status: COMPLETE

## What was done
Added vitest bench performance benchmarks in 3 packages, establishing throughput baselines with statistical rigor (ops/sec, percentiles, warmup).

### Task 1: Transcription & Export Benchmarks
- **midi-transcriber**: 5 benchmarks covering dense passages (64 16th notes), orchestral (5-track), multi-instrument (4-track), key changes, and full pipeline (transcribe + toComposition). Results: 4K-40K ops/sec.
- **midi-exporter**: 4 benchmarks covering 1-4 tracks, 4-8 measures (16-128 notes). Results: 3K-12K ops/sec. Key finding: @tonejs/midi binary encoding is the bottleneck.

### Task 2: Music-Engine Pitch & Duration Benchmarks
- **music-engine**: 9 benchmarks covering pitchToMidi, midiToPitch, pitchToString, shiftPitchBySemitones, durationToBeats, durationToSeconds, and batch conversion (88 keys). Results: 14M-24M ops/sec for single operations, 182K ops/sec for full piano range batch.

## Key metrics
| Package | Benchmark | Ops/sec |
|---------|-----------|---------|
| midi-transcriber | key change modulation | 40,550 |
| midi-transcriber | 5-track orchestral | 10,924 |
| midi-transcriber | full pipeline (orchestral) | 10,011 |
| midi-exporter | single track, 4 measures | 11,844 |
| midi-exporter | 4 tracks, 8 measures | 2,987 |
| music-engine | pitchToMidi | 24,057,901 |
| music-engine | durationToBeats | 23,923,557 |

## Files created/modified
- `packages/midi-transcriber/vitest.config.ts` (new)
- `packages/midi-transcriber/src/__tests__/benchmarks/transcription.bench.ts` (new)
- `packages/midi-exporter/vitest.config.ts` (new)
- `packages/midi-exporter/src/__tests__/benchmarks/export.bench.ts` (new)
- `packages/music-engine/vitest.config.ts` (new)
- `packages/music-engine/src/__tests__/benchmarks/pitchUtils.bench.ts` (new)
- `packages/midi-transcriber/package.json` (added bench script + vitest devDep)
- `packages/midi-exporter/package.json` (added bench script + vitest devDep)
- `packages/music-engine/package.json` (added bench script + vitest devDep)

## Commits
- `7346515` perf(13-03): add vitest bench performance benchmarks

## Notes
- Vitest coexists with Jest in the same packages — bench files use `.bench.ts` extension, Jest ignores them
- Run benchmarks with `pnpm --filter <package> bench`
