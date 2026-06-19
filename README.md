# Music Composer

**A browser-based music composition studio** — write, play back, and export real
sheet music, or create it from a hummed melody, a tapped rhythm, or a MIDI file.
Multi-track notation, real sampled instruments, and audio rendering that runs
entirely in the browser.

> 🔗 **Live demo:** _coming soon_ · 📄 [Architecture](./ARCHITECTURE.md) · 🔌 [API](./API.md)

<!-- TODO: add a screenshot or short GIF of the editor here — it's the single
     highest-impact addition for a portfolio README. -->

## What it does

- **Multi-track notation editor** — 32 instruments across strings, woodwinds,
  brass, percussion, and keyboards; dynamics, articulations, ties, tuplets,
  chords, and key/time signatures, with undo/redo and copy/paste.
- **Multiple input methods** — click-to-place notation, an on-screen piano,
  rhythm tapping, and **humming** (pitch detection → notation).
- **DAW-style views** — piano-roll and drum-grid editors alongside the score.
- **Real instrument playback** — VCSL orchestral samples and SplendidGrandPiano,
  streamed from a CDN and played through the Web Audio API.
- **Export** — MIDI, PDF, and audio (MP3/WAV) as a full mix or per-track stems,
  all rendered client-side; an optional backend adds studio-grade renders.
- **Import** — drop in a `.mid` file and it's transcribed to editable notation.

## Engineering highlights

The parts that were genuinely hard to build:

- **In-browser offline audio mixdown.** Renders a multi-track score to a single
  MP3/WAV entirely client-side — each track is rendered through an
  `OfflineAudioContext` with real sampled instruments, summed into one stereo
  buffer with peak limiting, and MP3-encoded in-browser (lamejs). No server in
  the loop. ([`audio-bridge/stemExport.ts`](./packages/audio-bridge/src/stemExport.ts))
- **Humming → notation.** Real-time monophonic pitch detection (autocorrelation)
  converts a sung melody into quantized, notated music. ([`creative-input`](./packages/creative-input))
- **MIDI transcription pipeline.** Parses arbitrary MIDI into an editable score
  with key-, time-signature-, dynamics-, tie-, and tuplet detection. ([`midi-transcriber`](./packages/midi-transcriber))
- **A real notation engine.** VexFlow-based engraving over a strict hierarchical
  model (`Composition → Track → Stave → Voice → Measure → Element`) with
  Zustand + zundo undo/redo across deeply nested state.
- **Cross-platform monorepo.** 12 packages share one music-domain core across a
  web app and a React Native app, with enforced dependency boundaries (e.g.
  `creative-input` is barred from `music-engine` to break a cycle) and
  platform-specific (`.web.ts`) module resolution.
- **Dual-tier audio rendering.** Browser playback/export via Web Audio + smplr;
  an optional Dockerized backend renders studio-grade audio with sfizz/FluidSynth
  against full-quality sample libraries served from a CDN.

Backed by ~840 tests across the workspace.

## Tech stack

| Area | Tools |
|------|-------|
| Language / build | TypeScript 5, pnpm workspaces, Turborepo, Vite 7 |
| Web app | React 19, Zustand (+ zundo), VexFlow 5 |
| Audio | Web Audio API, smplr, lamejs, OfflineAudioContext; sfizz / FluidSynth (backend) |
| Backend | Node, Express, Docker |
| Mobile | React Native, Expo |
| Testing | Vitest (unit), Playwright (e2e) — ~840 tests |
| Tooling | ESLint 9, Prettier |

## Architecture

A TypeScript monorepo with a shared music-domain core:

- **`apps/web`** — React 19 + Vite, the primary product.
- **`apps/backend`** — Node/Express, optional high-quality offline audio rendering.
- **`apps/mobile`** — React Native + Expo (in progress).
- **`packages/*`** — `music-engine` (model + state), `audio-bridge` (playback +
  client-side export), `music-renderer` (VexFlow), `midi-transcriber`,
  `midi-exporter`, `pdf-exporter`, `creative-input`, `types`, and more.

The web app is **fully functional as a static site** — notation, playback, MIDI,
PDF, and client-side audio export all work with no backend. Full design in
[ARCHITECTURE.md](./ARCHITECTURE.md); export interfaces in [API.md](./API.md).

## Running it locally

```bash
pnpm install
pnpm --filter web dev          # web app at http://localhost:5173
pnpm dev                       # or: all apps via Turborepo
```

```bash
pnpm test                      # all unit tests (Vitest)
pnpm --filter web build        # production web build → apps/web/dist
```

<!-- ACCURACY-SCORES-START -->
### Transcription accuracy

*No scores generated yet. Run `pnpm accuracy` to generate.*

<!-- ACCURACY-SCORES-END -->
