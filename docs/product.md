# Product Features

## Feature Matrix

| Feature | Web | iOS | Android | Status |
|---------|-----|-----|---------|--------|
| **Notation Display** |
| View sheet music | ✅ | ✅ | ✅ | Available |
| Multiple measures per line | ✅ | ✅ | ✅ | Available |
| Time signatures | ✅ | ✅ | ✅ | Available |
| Key signatures | ✅ | ✅ | ✅ | Available |
| Accidentals (auto) | ✅ | ✅ | ✅ | Available |
| Dynamics markings | ✅ | ✅ | ✅ | Available |
| Articulations | ✅ | ✅ | ✅ | Available |
| Ties | ✅ | ✅ | ✅ | Available |
| **Notation Editing** |
| Click-to-add notes | ✅ | 🔜 | 🔜 | Web only |
| Duration selection | ✅ | 🔜 | 🔜 | Web only |
| Rest input | ✅ | 🔜 | 🔜 | Web only |
| Dotted rhythms | ✅ | 🔜 | 🔜 | Web only |
| Chord input | ✅ | 🔜 | 🔜 | Web only |
| Delete/edit notes | 🔜 | 🔜 | 🔜 | Planned |
| Drag to reposition | 🔜 | 🔜 | 🔜 | Planned |
| **Audio Playback** |
| Play composition | ✅ | 🔜 | 🔜 | Web only |
| Note highlighting | ✅ | 🔜 | 🔜 | Web only |
| Stop playback | ✅ | 🔜 | 🔜 | Web only |
| Velocity dynamics | ✅ | 🔜 | 🔜 | Web only |
| Piano sounds | ✅ | 🔜 | 🔜 | Web only |
| Tempo control | ✅ | 🔜 | 🔜 | Web only |
| Metronome | 🔜 | 🔜 | 🔜 | Planned |
| **Demo Content** |
| Happy Birthday | ✅ | ✅ | ✅ | Available |
| Interstellar Theme | ✅ | ✅ | ✅ | Available |
| 青花瓷 | ✅ | ✅ | ✅ | Available |
| My Hero Academia | ✅ | ✅ | ✅ | Available |
| Lilium | ✅ | ✅ | ✅ | Available |
| **File Operations** |
| New composition | ✅ | 🔜 | 🔜 | Web only |
| MIDI import | ✅ | 🔜 | 🔜 | Web only |
| MIDI export | ✅ | 🔜 | 🔜 | Web only |
| PDF export | ✅ | 🔜 | 🔜 | Web only |
| WAV export | ✅ | 🔜 | 🔜 | Web only (via backend) |
| MP3 export | ✅ | 🔜 | 🔜 | Web only (via backend) |
| Local save | 🔜 | 🔜 | 🔜 | Planned |
| Load composition | 🔜 | 🔜 | 🔜 | Planned |
| MusicXML export | 🔜 | 🔜 | 🔜 | Planned |
| **Cloud Features** |
| User accounts | 🔜 | 🔜 | 🔜 | Planned |
| Cloud sync | 🔜 | 🔜 | 🔜 | Planned |
| Share compositions | 🔜 | 🔜 | 🔜 | Planned |
| **Advanced Editing** |
| Multiple tracks | 🔜 | 🔜 | 🔜 | Planned |
| Bass clef | 🔜 | 🔜 | 🔜 | Planned |
| Tuplets | 🔜 | 🔜 | 🔜 | Planned |
| Copy/paste | 🔜 | 🔜 | 🔜 | Planned |
| Undo/redo | 🔜 | 🔜 | 🔜 | Planned |

## Legend

- ✅ Available - Feature is implemented and working
- 🔜 Planned - Feature is on the roadmap
- ❌ Not planned - Not currently in scope

## Release Phases

### Phase 1-3 (Complete)
- Project setup, monorepo structure
- Core type system
- Basic notation rendering
- Web editing prototype

### Phase 4 (Complete)
- Audio playback with real piano sounds
- Velocity/dynamics support
- Demo songs with dynamics

### Phase 5 (Complete)
- Transcription pipeline
- MIDI file parsing and analysis
- Key/time signature detection
- Tie and dynamics detection
- Tuplet recognition

### Phase 6 (Complete)
- Export capabilities
- MIDI export (client-side)
- PDF sheet music export (client-side)
- High-quality audio export (Docker backend with sfizz)
  - WAV (uncompressed, 48kHz 24-bit)
  - MP3 (128/192/320 kbps quality options)
- MIDI import with full transcription
- Salamander Grand Piano SFZ soundfont (707MB, 16 velocity layers)

### Phase 7+ (Planned)
- Native audio (iOS/Android)
- Mobile editing controls
- Local persistence
- Cloud backend
- User accounts
- Advanced notation features

## Export Quality Tiers

| Quality | Sample Rate | Bit Depth | MP3 Bitrate | Use Case |
|---------|-------------|-----------|-------------|----------|
| Standard | 44.1 kHz | 16-bit | 128 kbps | Quick preview |
| High | 48 kHz | 16-bit | 192 kbps | General sharing |
| Studio | 48 kHz | 24-bit | 320 kbps | Professional use |

## Backend Requirements

Audio export requires the Docker backend running:

```bash
# From monorepo root
docker compose -f apps/backend/docker-compose.yml up

# Downloads Salamander Piano on first run (~707MB)
```

Client-side exports (MIDI, PDF) work without the backend.
