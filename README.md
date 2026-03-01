# Music Composer

Anyone can create music they can hear and share. Transform any input -- notation, humming, tapping -- into playable sheet music with real instrumental sounds.

## Features

- **Multi-track notation editor** with 32 instruments across strings, woodwinds, brass, percussion, and keyboards
- **Creative input methods** -- piano keyboard, rhythm tapping, and humming-to-notation
- **Piano roll and drum sequencer** editors for DAW-style composition
- **Multiple export formats** -- MIDI, PDF, WAV, and MP3
- **High-quality rendering** with VCSL orchestral samples and SplendidGrandPiano
- **Arrangement system** with sections, blocks, and loop regions

## Getting Started

```bash
pnpm install
pnpm dev
```

## Architecture

Monorepo with pnpm + Turborepo:

- `apps/web` -- Vite React web application
- `apps/backend` -- Node/Express backend for high-quality audio rendering
- `packages/music-engine` -- Core music theory, composition model, and utilities
- `packages/audio-bridge` -- Frontend audio playback with smplr
- `packages/audio-renderer` -- Backend sfizz/FluidSynth rendering
- `packages/midi-transcriber` -- MIDI file parsing and transcription
- `packages/midi-exporter` -- Composition to MIDI export
- `packages/pdf-exporter` -- Score to PDF rendering
- `packages/creative-input` -- Pitch detection, rhythm analysis, and quality scoring
- `packages/types` -- Shared TypeScript types
- `packages/ui` -- Shared UI components

## Testing

```bash
pnpm test                    # Run all tests
pnpm accuracy                # Generate accuracy report
pnpm update-readme-scores    # Update README with latest scores
```

<!-- ACCURACY-SCORES-START -->
### Accuracy Scores

*No scores generated yet. Run `pnpm accuracy` to generate.*

<!-- ACCURACY-SCORES-END -->
