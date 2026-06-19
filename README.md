# Music Composer

**Anyone can create music they can hear and share.** Turn notation, a hummed
melody, or tapped rhythm into real, playable sheet music with high-quality
instrument sounds — then export it as MIDI, PDF, or audio.

> 🔗 **Live demo:** _coming soon_ · 📄 [Architecture](./ARCHITECTURE.md) · 🔌 [API](./API.md)

## The problem

Music notation software is powerful but intimidating, and most "easy" tools
either sound like MIDI beeps or lock real instruments behind a paywall. People
who can hum a tune or tap a beat have no fast path from idea to shareable score.

## The product

A browser-based composition tool that meets people where they are:

- **Multi-track notation editor** — 32 GM instruments across strings, woodwinds,
  brass, percussion, and keyboards, with dynamics, articulations, ties, and tuplets.
- **Creative input** — enter music by playing an on-screen piano, tapping rhythms,
  or **humming** (pitch detection → notation).
- **DAW-style views** — piano-roll and drum-grid editors alongside notation.
- **Real instrument playback** — VCSL orchestral samples and SplendidGrandPiano,
  streamed from a CDN and played in the browser.
- **Arrangement system** — reusable sections and a timeline for song structure.
- **Export anywhere** — MIDI, PDF, and audio (MP3/WAV) as a full mix or per-track
  stems, all rendered **client-side**; an optional backend adds studio-grade renders.
- **Import** — drop in a `.mid` file and it's transcribed to editable notation.

Editing niceties: undo/redo, copy/paste, chord input, key/time signatures.

## Who it's for

Hobbyist musicians, songwriters, students, and educators who want to capture and
share musical ideas without learning professional notation software.

## How it works

A TypeScript monorepo (pnpm + Turborepo) with a shared music-domain core:

- **`apps/web`** — React 19 + Vite. The primary product.
- **`apps/backend`** — Node/Express. Optional high-quality offline audio rendering (sfizz/FluidSynth).
- **`apps/mobile`** — React Native + Expo (in progress).
- **`packages/*`** — the domain core: `music-engine` (model + Zustand/zundo state),
  `audio-bridge` (smplr playback + client-side export), `music-renderer` (VexFlow),
  `midi-transcriber`, `midi-exporter`, `pdf-exporter`, `creative-input`, `types`, and more.

The web app is **fully functional as a static site** — notation, playback, MIDI,
PDF, and client-side audio export all work with no backend. See
[ARCHITECTURE.md](./ARCHITECTURE.md) for the full picture and [API.md](./API.md)
for the export interfaces.

## Getting started

```bash
pnpm install
pnpm dev                       # run all apps via Turborepo
pnpm --filter web dev          # just the web app
```

## Testing & build

```bash
pnpm test                      # all unit tests (Vitest)
pnpm --filter web build        # production web build → apps/web/dist
pnpm accuracy                  # regenerate transcription accuracy report
```

Tooling: TypeScript 5 · Vitest · Playwright (e2e) · ESLint 9 · Prettier.

<!-- ACCURACY-SCORES-START -->
### Accuracy Scores

*No scores generated yet. Run `pnpm accuracy` to generate.*

<!-- ACCURACY-SCORES-END -->
