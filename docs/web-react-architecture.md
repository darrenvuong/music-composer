# Web React Architecture

## Directory Structure

```
apps/web/src/
├── main.tsx              # Entry point, React root
├── App.tsx               # Root component
├── App.css               # Global styles
├── index.css             # Base styles
├── vite-env.d.ts         # Vite type declarations
├── components/
│   ├── NotationEditor.tsx    # Main editor orchestrator
│   ├── NotationEditor.css
│   ├── ScoreView.tsx         # VexFlow canvas rendering
│   ├── Toolbar.tsx           # Duration/rest/dot controls
│   ├── Toolbar.css
│   ├── ChordPalette.tsx      # Chord type selector
│   ├── ChordPalette.css
│   ├── ExportDropdown.tsx    # Export format/quality selector
│   └── ExportDropdown.css
├── hooks/
│   ├── useAudio.ts              # Audio playback state
│   ├── useCompositionActions.ts # Composition mutations
│   └── useExport.ts             # Backend export API integration
├── utils/
│   ├── demoSongs.ts          # Pre-built compositions
│   ├── musicTheory.ts        # Chord building, measure math
│   ├── pitchUtils.ts         # Staff click → pitch conversion
│   └── vexflowRenderer.ts    # VexFlow helper functions
└── assets/
```

## Component Hierarchy

```
App
└── NotationEditor
    ├── Header (inline)
    │   ├── Title display
    │   ├── Time signature picker
    │   ├── Key signature picker
    │   ├── Tempo control
    │   ├── Play/Stop button
    │   ├── Import MIDI button
    │   ├── ExportDropdown
    │   └── Demo song buttons
    ├── Toolbar
    │   ├── Duration buttons (whole→16th)
    │   ├── Rest toggle
    │   └── Dot toggle
    ├── ChordPalette
    │   └── Chord type buttons (none/major/minor/dom7)
    └── ScoreView
        └── Canvas (VexFlow rendering)
```

## State Management

**Zustand store** in `packages/music-engine/src/store/`:

```typescript
useCompositionStore
├── composition: Composition | null
├── setComposition()
├── addElement()
├── addMeasure()
├── updateTimeSignature()
└── updateKeySignature()
```

**Local state** in NotationEditor:
- `selectedDuration` - Current note length
- `isRestMode` - Adding rests vs notes
- `isDotted` - Dotted rhythm active
- `chordType` - Current chord type

**Export state** via useExport hook:
- `isExporting` - Export in progress
- `progress` - Export progress (0-100)
- `error` - Export error message
- `audioPreviewUrl` - Blob URL for audio preview

## Data Flow

### Note Input

```
User clicks staff
    ↓
ScoreView.onStaffClick(pitch)
    ↓
NotationEditor.handleStaffClick()
    ├── playNote() → Audio playback
    └── appendElement() → Store update
        ↓
    useCompositionStore.addElement()
        ↓
    ScoreView re-renders via subscription
```

### MIDI Import

```
User selects .mid file
    ↓
NotationEditor.handleMidiImport()
    ↓
file.arrayBuffer()
    ↓
transcribeMidi(buffer) → TranscriptionResult
    ↓
toComposition(result) → Composition
    ↓
setComposition() → Store update
    ↓
ScoreView re-renders
```

### Audio Export

```
User clicks Export → selects format/quality
    ↓
ExportDropdown triggers useExport.exportAudio()
    ↓
POST /api/export/audio { composition, format, quality }
    ↓
Backend renders audio (sfizz + ffmpeg)
    ↓
Response blob → createObjectURL()
    ↓
audioPreviewUrl set → audio element plays preview
    ↓
Download link enabled
```

## Key Dependencies

| Package | Purpose |
|---------|---------|
| `vexflow` | Music notation rendering |
| `soundfont-player` | Piano sample playback (real-time) |
| `music-engine` | Factories, store, validation |
| `music-renderer` | VexFlow rendering helpers |
| `midi-transcriber` | MIDI file import |
| `types` | Shared TypeScript types |

## Rendering Pipeline

1. `ScoreView` subscribes to composition changes
2. On change, `render()` callback fires
3. VexFlow `Renderer` creates SVG context
4. Measures grouped into rows by width calculation
5. Each measure → `Stave` + `Voice` + `StaveNotes`
6. Accidentals auto-applied via VexFlow
7. Ties rendered between connected notes
8. Dynamics rendered as text annotations
9. Highlights applied for playing note

## Export Formats

| Format | Client/Server | Implementation |
|--------|---------------|----------------|
| MIDI | Client | midi-exporter → download |
| PDF | Client | pdf-exporter → jsPDF → download |
| WAV | Server | POST /api/export/audio |
| MP3 | Server | POST /api/export/audio |

## Audio Quality Options

| Quality | MP3 Bitrate | Sample Rate | Use Case |
|---------|-------------|-------------|----------|
| Standard | 128 kbps | 44.1 kHz | Quick preview |
| High | 192 kbps | 48 kHz | General sharing |
| Studio | 320 kbps | 48 kHz | Professional use |

## Error Handling

- **Import errors**: Invalid MIDI format → toast notification
- **Export errors**: Server unavailable → error message in dropdown
- **Playback errors**: Soundfont load failure → console warning
- **Render errors**: Invalid notation → graceful fallback

## Performance Considerations

- VexFlow renders on-demand (not on every keystroke)
- Audio samples loaded lazily on first play
- Export requests debounced
- Large compositions paginated in view
