# Benchmark MIDI Suite

Programmatically generated MIDI files for stress-testing the rendering and transcription pipelines. Each file targets a specific failure mode so regressions are immediately attributable.

## Regenerating Files

```bash
pnpm generate-benchmarks
```

Or directly:

```bash
npx tsx benchmarks/midi/generateAll.ts
```

Files are written to `benchmarks/midi/output/`. This directory is gitignored since the generators are the source of truth.

## File Catalog

| File | Category | What Failure It Exposes |
|------|----------|------------------------|
| `dynamics-range.mid` | Dynamics | Instruments that clip at high velocity or are inaudible at low velocity |
| `crescendo-decrescendo.mid` | Dynamics | Non-smooth volume transitions, quantized dynamics steps |
| `subito-dynamics.mid` | Dynamics | Instruments that cannot handle abrupt dynamic shifts, lagging gain envelopes |
| `long-pedal-span.mid` | Pedal | Memory buildup from sustained samples, muddiness from overlapping decays |
| `pedal-across-chords.mid` | Pedal | Dissonant bleed when pedal sustains previous chord into new harmony |
| `half-pedal.mid` | Pedal | Instruments/renderers that only support binary pedal (on/off) rather than continuous |
| `dense-polyphony.mid` | Polyphony | Voice stealing, dropped notes in dense textures |
| `thick-chords.mid` | Polyphony | Rendering artifacts when polyphony exceeds instrument sample limits |
| `rapid-arpeggios.mid` | Polyphony | Timing precision, note-on/note-off race conditions, sample triggering latency |
| `accelerando.mid` | Tempo | Tempo interpolation errors, timing drift |
| `ritardando.mid` | Tempo | Tempo interpolation errors, long-note rendering at very slow tempos |
| `abrupt-tempo-shifts.mid` | Tempo | Abrupt tempo handling, note timing alignment after tempo changes |
| `trills-tremolos.mid` | Articulation | Fast note repetition, sample re-triggering artifacts |
| `rapid-repeated-notes.mid` | Articulation | Sample playback artifacts when same note re-triggers before previous decays |
| `silence-gaps.mid` | Edge Cases | Incorrect silence handling, timing drift after gaps |
| `extreme-registers.mid` | Edge Cases | Missing samples at extreme high/low registers, pitch accuracy at limits |
| `max-velocity.mid` | Edge Cases | Clipping, distortion at maximum velocity |

## Architecture

- `generators/` — TypeScript modules that programmatically build MIDI using `@tonejs/midi`
- `generators/index.ts` — Master index with `ALL_GENERATORS` array and `GeneratorEntry` interface
- `generateAll.ts` — Script that calls all generators and writes `.mid` files + validates them
- `output/` — Generated MIDI files (gitignored)

## Adding a New Generator

1. Create or modify a generator function in `generators/{category}.ts`
2. Export it from `generators/index.ts`
3. Add the function call to the `ALL_GENERATORS` array
4. Run `pnpm generate-benchmarks` to regenerate all files
