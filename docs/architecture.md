# System Architecture

## Monorepo Structure

```
music-composer/
├── apps/
│   ├── web/          # React + Vite web app
│   ├── mobile/       # React Native (Expo) app
│   └── backend/      # Express API server (Docker + sfizz)
├── packages/
│   ├── types/           # Shared TypeScript types
│   ├── music-engine/    # Core logic, state, factories
│   ├── music-renderer/  # VexFlow notation rendering
│   ├── audio-bridge/    # Platform audio abstraction
│   ├── audio-renderer/  # Server-side audio rendering (sfizz/FluidSynth)
│   ├── midi-exporter/   # Composition → MIDI file conversion
│   ├── midi-transcriber/# MIDI file → Composition import
│   ├── pdf-exporter/    # Composition → PDF sheet music
│   ├── ui/              # Shared UI components
│   ├── utils/           # Common utilities
│   └── api-client/      # Backend API client
└── docs/                # Documentation
```

## Package Dependencies

```
                         ┌──────────┐
                         │  types   │
                         └────┬─────┘
                              │
    ┌─────────────────────────┼─────────────────────────┐
    │           │             │             │           │
    ▼           ▼             ▼             ▼           ▼
┌───────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐
│ utils │ │music-engine│ │audio-bridge│ │midi-exporter│ │midi-transcriber│
└───────┘ └─────┬─────┘ └───────────┘ └───────────┘ └───────────┘
                │
                ▼
         ┌──────────────┐
         │music-renderer│
         └──────────────┘
                │
     ┌──────────┴──────────┐
     ▼                     ▼
┌─────────┐          ┌──────────┐
│apps/web │          │apps/mobile│
└────┬────┘          └──────────┘
     │
     ▼ (API calls)
┌─────────────┐
│apps/backend │◄─── audio-renderer, midi-exporter, pdf-exporter
└─────────────┘
```

## Platform Strategy

| Layer | Web | Mobile (iOS/Android) | Backend |
|-------|-----|----------------------|---------|
| UI Framework | React + Vite | React Native + Expo | Express |
| Notation | VexFlow (SVG) | VexFlow (react-native-svg) | - |
| Audio Playback | Web Audio API + soundfont-player | Native audio (planned) | - |
| Audio Export | - | - | sfizz + ffmpeg |
| Storage | localStorage | AsyncStorage / SQLite | Filesystem |
| State | Zustand | Zustand | Stateless |

## Backend Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Docker Container (Ubuntu 22.04)              │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   Express API Server                      │   │
│  │                    (Node.js + tsx)                        │   │
│  ├─────────────────────────────────────────────────────────┤    │
│  │  GET /health          │  Health check                    │    │
│  │  POST /api/export/audio│  Render composition to MP3/WAV │    │
│  │  GET /api/export/health│  Export service status         │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│                              ▼                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   Export Service                          │   │
│  ├─────────────────────────────────────────────────────────┤    │
│  │  1. Composition → MIDI (midi-exporter)                   │    │
│  │  2. MIDI → WAV (sfizz_render + SFZ soundfont)           │    │
│  │  3. WAV → MP3 (ffmpeg, if requested)                    │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│              ┌───────────────┴───────────────┐                  │
│              ▼                               ▼                   │
│  ┌───────────────────┐           ┌───────────────────┐          │
│  │   sfizz_render    │           │      ffmpeg       │          │
│  │  (SFZ sampler)    │           │ (audio converter) │          │
│  └───────────────────┘           └───────────────────┘          │
│              │                                                   │
│              ▼                                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              Salamander Grand Piano SFZ                    │  │
│  │         (707 MB, 48kHz, 24-bit, 16 velocity layers)       │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### Audio Quality Presets

| Quality | Sample Rate | Bit Depth | MP3 Bitrate | Use Case |
|---------|-------------|-----------|-------------|----------|
| Standard | 44.1 kHz | 16-bit | 128 kbps | Quick preview |
| High | 48 kHz | 16-bit | 192 kbps | General use |
| Studio | 48 kHz | 24-bit | 320 kbps | Professional |

## Data Persistence

| Platform | Local | Cloud (planned) |
|----------|-------|-----------------|
| Web | localStorage | API sync |
| Mobile | AsyncStorage | API sync |

Composition format: JSON serialization of `Composition` type.

## Audio Pipeline

### Real-time Playback (Web)

```
NoteElement
    ↓
ScheduledNote { pitch, duration, startTime, velocity }
    ↓
soundfont-player → Web Audio API → Speaker
```

### High-Quality Export (Backend)

```
Composition (JSON)
    ↓
midi-exporter → MIDI file (in memory)
    ↓
sfizz_render + Salamander SFZ → WAV (48kHz, 24-bit)
    ↓
ffmpeg (optional) → MP3 (up to 320kbps)
    ↓
HTTP Response → Browser download
```

### MIDI Import (Web)

```
MIDI File (user upload)
    ↓
midi-transcriber → TranscriptionResult
    │   ├── parsed notes with timing
    │   ├── key signature detection
    │   ├── time signature detection
    │   ├── dynamics (velocity → pp/mf/ff)
    │   ├── ties (sustained notes)
    │   └── tuplets (triplets, etc.)
    ↓
toComposition() → Composition
    ↓
Zustand store → UI update
```

## Export Formats

| Format | Package | Output |
|--------|---------|--------|
| MIDI | midi-exporter | .mid file (Standard MIDI File) |
| PDF | pdf-exporter | Sheet music via jsPDF + svg2pdf |
| WAV | audio-renderer | Uncompressed audio |
| MP3 | audio-renderer + ffmpeg | Compressed audio |

## Build & Deploy

| App | Build | Deploy Target |
|-----|-------|---------------|
| Web | Vite | Vercel/Netlify |
| Mobile | EAS Build | App Store / Play Store |
| Backend | Docker (Ubuntu + sfizz) | AWS/GCP/Any Docker host |

### Docker Build

```bash
# From monorepo root
docker compose -f apps/backend/docker-compose.yml up --build

# Container includes:
# - Node.js 20.x
# - pnpm
# - sfizz_render (built from source)
# - ffmpeg
```

## Security Considerations

- Auth: OAuth2 / JWT tokens (planned)
- API: HTTPS only, rate limiting, CORS configured
- Storage: Encrypted at rest
- Mobile: Secure enclave for tokens
- Backend: Stateless, no user data persisted
