# Architecture

Music Composer is a TypeScript monorepo (pnpm + Turborepo) that shares a single
music-domain core across a web app, a mobile app, and a rendering backend.

## Apps & packages

```
apps/
  web/        React 19 + Vite — primary product (notation editor, playback, export)
  mobile/     React Native + Expo — mobile client (in progress)
  backend/    Node + Express — high-quality offline audio rendering

packages/
  types/            Shared TypeScript types (the music data model). Depended on by everything.
  music-engine/     Core music theory, composition model, Zustand stores, factories
  audio-bridge/     Browser audio: smplr playback + client-side audio export (Web Audio)
  audio-renderer/   Server audio: sfizz / FluidSynth offline rendering
  music-renderer/   VexFlow notation rendering (SVG on web, react-native-svg on mobile)
  midi-transcriber/ MIDI file → Composition (import)
  midi-exporter/    Composition → MIDI file (export)
  pdf-exporter/     Composition / score SVG → PDF
  creative-input/   Pitch detection, rhythm analysis, humming-to-notation quality scoring
  api-client/       Typed client for the backend API
  ui/               Shared UI components + cross-platform store glue
  utils/            Framework-agnostic helpers
```

## Dependency graph

`types` sits at the root; `music-engine` is the domain core most packages build on.

```
types ◄── (everything)

music-engine ──► types
audio-bridge ──► music-engine, types
audio-renderer ──► music-engine, types
music-renderer ──► music-engine, types
midi-transcriber ──► music-engine, types
midi-exporter ──► music-engine, midi-transcriber, types
pdf-exporter ──► types
creative-input ──► types        (no music-engine dep — avoids a cycle)
api-client ──► types
ui ──► types
utils ──► (none)

apps/web ──► audio-bridge, creative-input, midi-exporter, midi-transcriber,
             music-engine, music-renderer, pdf-exporter, ui, types
apps/backend ──► audio-renderer, midi-exporter, music-engine, types
apps/mobile ──► audio-bridge, music-engine, music-renderer, ui, utils, types
```

In dev, Vite aliases each workspace package straight to its `src/` (no pre-build),
prefers `.web.ts(x)` extensions for platform-specific files, and force-dedupes
`react` / `react-dom` / `zustand` to a single instance.

## Data model

Defined in `packages/types/src/music/`. The composition is a strict hierarchy:

```
Composition
└── Track[]            (instrument, view mode: notation | piano-roll | drum-grid)
    └── Stave[]
        └── Voice[]
            └── Measure[]
                └── MeasureElement = Note | Rest | Chord | Tuplet
```

`Pitch` is `{ step, octave, alter }`. Compositions also carry timeline-level
expression events (pedal, tempo, time-signature, volume/CC, hairpins) and an
optional `sections` + `arrangement` model for song structure. `schemaVersion`
gates future migrations.

> Note: older code paths reference a legacy `parts` array; `staves` is the
> current model. New code should use `staves`.

## State management

Zustand 5 lives in `music-engine` (`useCompositionStore`, `useEditorStore`).
Undo/redo is provided by **zundo** middleware over the composition store. The
web and mobile apps consume the same stores through `ui`.

## Notation rendering

`music-renderer` wraps **VexFlow 5**. On web it renders to SVG; on mobile it
renders through `react-native-svg`. The web `ScoreView` subscribes to store
changes and re-renders on demand (not per keystroke).

## Audio pipeline

### Real-time playback (web)
`smplr` instruments (Soundfont / SplendidGrandPiano / VCSL) play through the Web
Audio API. Samples stream from the Cloudflare R2 CDN. A synthetic convolution
reverb is applied on a shared master bus.

### Client-side export (no backend)
All of these run entirely in the browser:

| Output | Module | How |
|--------|--------|-----|
| MIDI | `midi-exporter` | `compositionToMidiBlob()` |
| PDF | `pdf-exporter` | score SVG → jsPDF |
| Audio stems (per track, MP3/WAV) | `audio-bridge/stemExport` | `OfflineAudioContext` + smplr + lamejs / audiobuffer-to-wav |
| Audio full mix (MP3/WAV) | `audio-bridge` `exportMix()` | renders each track offline, sums to one stereo buffer (peak-limited), encodes |
| Live mix recording (WebM) | `audio-bridge/recordMix` | `MediaRecorder` taps the master output during playback |

Offline rendering throws if instrument samples fail to load — it never degrades
to placeholder/oscillator audio.

### Backend "studio" export (optional)
`POST /api/export/audio` renders a single high-quality mix server-side via
`audio-renderer` (sfizz / FluidSynth with full-quality WAV+SFZ instruments),
then encodes WAV/MP3. The web UI only surfaces this when `VITE_API_URL` is set;
otherwise the client-side mix above covers audio export. See [API.md](./API.md).

### MIDI import
`midi-transcriber` parses an uploaded `.mid` (key/time detection, dynamics,
ties, tuplets) into a `Composition` and loads it into the store.

## CDN assets (Cloudflare R2)

Two completely separate tiers (bucket `music-composer-assets`):
- **Frontend** — browser-optimized OGG for smplr (`soundfonts/`, `splendid-grand-piano/`, `vcsl/`, `drum-machines/`). URLs in `packages/audio-bridge/src/audioConfig.ts`.
- **Backend** — full-quality WAV+SFZ/SF2 archives for offline rendering (`backend-instruments/`), managed by `apps/backend/instruments.json`.

## Build & deploy

| App | Build | Target |
|-----|-------|--------|
| web | `pnpm --filter web build` → static `dist/` | Any static host (Cloudflare Pages / Vercel / Netlify) |
| backend | Docker (Node + sfizz + ffmpeg) | Any container host |
| mobile | EAS Build | App Store / Play Store |

The web app is fully functional as a static deploy — notation, playback, MIDI,
PDF, and client-side audio export all work without the backend. The backend adds
only the server-side studio render.

## Tooling

pnpm workspaces · Turborepo · TypeScript 5 · Vitest (unit) · Playwright (e2e) ·
ESLint 9 (flat config) · Prettier. Audio/musical tuning constants are centralized
in `audioConfig.ts` (one per side: audio-bridge for frontend, audio-renderer for
backend) — never hardcoded inline.
