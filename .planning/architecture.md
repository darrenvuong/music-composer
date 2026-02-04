# Music Composer Architecture

> "We are building a creative operating system for music"

## Vision: Five Layers of Music Creation

A true end-to-end music creation platform spans five layers:

| Layer | Purpose | Examples |
|-------|---------|----------|
| **1. Idea Capture** | Get music in | Hum, tap, play MIDI, draw, type, import audio |
| **2. Music Representation** | Canonical model | Events (notes, timing, pedal, tempo, structure) |
| **3. Creation & AI** | Transform & generate | Harmonize, orchestrate, transcribe, style-transfer |
| **4. Sound & Production** | Make it sound good | Instruments, mixing, rendering, export |
| **5. Sharing & Collaboration** | Get it out | Comments, versions, publishing, marketplace |

---

## Current State (January 2025)

### What Exists

| Layer | Status | Implementation |
|-------|--------|----------------|
| Idea Capture | Partial | Piano keyboard, click-to-add, MIDI import, pitch detection (unused) |
| Music Representation | Notation-first | Composition → Track → Part → Voice → Measure → Element |
| Creation & AI | None | Future |
| Sound & Production | Basic | Piano playback (web), audio export (backend) |
| Sharing | Export only | PDF, MIDI, MusicXML, audio export |

### Project Structure

```
music-composer/
├── apps/
│   ├── web/              # React web app (primary)
│   ├── mobile/           # React Native (secondary)
│   └── backend/          # Express server (audio export)
│
├── packages/
│   ├── types/            # Core type definitions
│   ├── music-engine/     # State management, factories, music theory
│   ├── audio-bridge/     # Frontend audio (smplr/SplendidGrandPiano)
│   ├── audio-renderer/   # Backend audio (FluidSynth/sfizz)
│   ├── midi-transcriber/ # MIDI → Composition
│   ├── midi-exporter/    # Composition → MIDI
│   ├── pdf-exporter/     # Notation → PDF/PNG
│   ├── creative-input/   # Pitch detection, rhythm quantization
│   ├── music-renderer/   # VexFlow notation rendering
│   ├── ui/               # Shared UI components
│   └── utils/            # Common utilities
```

---

## Canonical Event Model

### Philosophy

> Store music as **events**, derive **notation** as a view.

The canonical model is the single source of truth. Everything else derives from it:
- Notation view (measures, beams, stems)
- Audio playback (scheduled notes)
- MIDI export
- AI processing

### Current vs Future Data Flow

```
CURRENT (Notation-First):
  User Edit → Notation Model → MIDI Export → Audio
                    ↓
              Notation View

FUTURE (Event-First):
  User Edit → Canonical Events → Notation View (derived)
                    ↓
              Audio Playback (direct)
                    ↓
              MIDI Export (direct)
                    ↓
              AI Processing (direct)
```

### Event Model Design

```typescript
// packages/types/src/events/index.ts

/**
 * Base event with absolute timing.
 * All times in ticks (PPQ-independent via normalization).
 */
interface MusicEvent {
  id: string;
  type: string;
  time: number;           // Absolute time in ticks from start
  trackId: string;        // Which track this belongs to
}

/**
 * A pitched note event.
 */
interface NoteEvent extends MusicEvent {
  type: 'note';
  pitch: number;          // MIDI pitch (concert pitch, always)
  duration: number;       // Duration in ticks
  velocity: number;       // 0-127
  articulations?: ArticulationType[];
}

/**
 * Control events (pedal, tempo, dynamics).
 */
interface PedalEvent extends MusicEvent {
  type: 'pedal';
  pedalType: 'sustain' | 'soft' | 'sostenuto';
  value: number;          // 0 = off, 127 = on
}

interface TempoEvent extends MusicEvent {
  type: 'tempo';
  bpm: number;
}

interface DynamicEvent extends MusicEvent {
  type: 'dynamic';
  dynamic: Dynamic;       // ppp, pp, p, mp, mf, f, ff, fff
}

/**
 * Union of all event types.
 */
type MusicEvent = NoteEvent | PedalEvent | TempoEvent | DynamicEvent | ...;

/**
 * The canonical composition model.
 */
interface CanonicalComposition {
  id: string;
  title: string;
  composer?: string;

  // Global settings
  ppq: number;                    // Pulses per quarter note (resolution)
  initialTempo: number;
  initialTimeSignature: TimeSignature;
  initialKeySignature: KeySignature;

  // Tracks (instrument assignments)
  tracks: TrackDefinition[];

  // All events, sorted by time
  events: MusicEvent[];

  // Metadata
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}
```

### Notation as Derived View

```typescript
// packages/music-engine/src/notation/deriveNotation.ts

interface NotationView {
  trackId: string;
  clef: ClefType;
  keySignature: KeySignature;
  measures: DerivedMeasure[];
}

interface DerivedMeasure {
  number: number;
  timeSignature: TimeSignature;
  elements: DerivedElement[];
  beamGroups: BeamGroup[];
}

/**
 * Derive notation from events.
 * This is a pure function: same events → same notation.
 */
function deriveNotation(
  composition: CanonicalComposition,
  trackId: string,
  options: NotationOptions
): NotationView {
  const trackEvents = composition.events.filter(e => e.trackId === trackId);
  // ... quantization, beaming, stem direction, etc.
}
```

### Migration Strategy

The current notation model works well. We'll:
1. Keep existing `Composition` type for now
2. Add `CanonicalComposition` as parallel model
3. Create bidirectional converters
4. Gradually migrate features to use canonical model
5. Eventually deprecate notation-first model

```typescript
// Converters
function compositionToCanonical(c: Composition): CanonicalComposition;
function canonicalToComposition(c: CanonicalComposition): Composition;
```

---

## Backend Architecture

### Design Principle: Service Interfaces Now, Separation Later

The backend will be coded with **service abstractions** from day one. Each service:
- Has a clear interface (TypeScript interface)
- Can be called locally (in-process) or remotely (HTTP/gRPC)
- Has no direct dependencies on other services (uses interfaces)

This allows us to:
1. **Launch as monolith** - Simple deployment, single container
2. **Scale later** - Extract services as independent deployments when needed
3. **Test easily** - Mock service interfaces in tests

### Service Boundaries

```
┌─────────────────────────────────────────────────────────────────┐
│                     Backend (Monolith Today)                     │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    Service Interfaces                     │   │
│  ├────────────────┬───────────────┬─────────────────────────┤   │
│  │                │               │                         │   │
│  │  IAudioService │ INotation-    │  IInstrumentService     │   │
│  │                │ Service       │                         │   │
│  │  - render()    │ - toPdf()     │  - getInstrument()      │   │
│  │  - getStatus() │ - toPng()     │  - listInstruments()    │   │
│  │                │ - toParts()   │  - getSoundfont()       │   │
│  │                │               │                         │   │
│  └────────────────┴───────────────┴─────────────────────────┘   │
│                              │                                   │
│  ┌───────────────────────────┴──────────────────────────────┐   │
│  │                  Canonical Event Model                    │   │
│  │            (Shared data contract for all services)        │   │
│  └───────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Service Interfaces

```typescript
// packages/types/src/services/audio.ts

interface IAudioService {
  /**
   * Render composition to audio.
   */
  render(request: AudioRenderRequest): Promise<AudioRenderResult>;

  /**
   * Get service health/status.
   */
  getStatus(): Promise<AudioServiceStatus>;
}

interface AudioRenderRequest {
  composition: CanonicalComposition;  // or Composition for now
  format: 'wav' | 'mp3' | 'flac';
  quality: 'standard' | 'high' | 'studio';
  instrumentOverrides?: Record<string, string>;  // trackId → soundfontId
}

interface AudioRenderResult {
  buffer: Buffer;
  format: string;
  sampleRate: number;
  durationSeconds: number;
}
```

```typescript
// packages/types/src/services/notation.ts

interface INotationService {
  /**
   * Render to PDF.
   */
  toPdf(request: NotationRenderRequest): Promise<Buffer>;

  /**
   * Render to PNG.
   */
  toPng(request: NotationRenderRequest): Promise<Buffer>;

  /**
   * Extract individual parts.
   */
  toParts(request: PartsExportRequest): Promise<PartResult[]>;
}
```

```typescript
// packages/types/src/services/instrument.ts

interface IInstrumentService {
  /**
   * Get instrument definition.
   */
  getInstrument(id: string): Promise<InstrumentDefinition>;

  /**
   * List all available instruments.
   */
  listInstruments(filter?: InstrumentFilter): Promise<InstrumentDefinition[]>;

  /**
   * Get soundfont path/URL for an instrument.
   */
  getSoundfont(instrumentId: string, tier: 'frontend' | 'backend'): Promise<SoundfontInfo>;
}
```

### Implementation Pattern

```typescript
// apps/backend/src/services/AudioService.ts

import { IAudioService, AudioRenderRequest, AudioRenderResult } from 'types';
import { IInstrumentService } from 'types';

/**
 * Local implementation of IAudioService.
 * Runs in-process, uses other service interfaces.
 */
export class AudioService implements IAudioService {
  constructor(
    private instrumentService: IInstrumentService,
    private config: AudioServiceConfig
  ) {}

  async render(request: AudioRenderRequest): Promise<AudioRenderResult> {
    // 1. Get instrument soundfonts via IInstrumentService
    const instruments = await this.loadInstruments(request);

    // 2. Convert to MIDI
    const midi = compositionToMidi(request.composition);

    // 3. Render audio
    const wav = await this.renderMidi(midi, instruments, request.quality);

    // 4. Convert format if needed
    return this.convertFormat(wav, request.format);
  }
}
```

```typescript
// apps/backend/src/index.ts

// Wire up services (dependency injection)
const instrumentService = new InstrumentService(instrumentConfig);
const audioService = new AudioService(instrumentService, audioConfig);
const notationService = new NotationService(instrumentService, notationConfig);

// Create service container
const services = {
  audio: audioService,
  notation: notationService,
  instrument: instrumentService,
};

// Mount routes that use services
app.use('/api/export', createExportRouter(services));
```

### Future: Service Extraction

When ready to scale, extract a service:

```typescript
// Before: In-process call
const result = await audioService.render(request);

// After: HTTP call (same interface!)
const audioClient = new AudioServiceClient('http://audio-service:3001');
const result = await audioClient.render(request);

// The consuming code doesn't change - same IAudioService interface
```

---

## Instrument System

### Instrument Registry

```typescript
// packages/types/src/instrument.ts

interface InstrumentDefinition {
  id: string;                       // e.g., 'violin', 'piano', 'trumpet-bb'
  name: string;                     // Display name
  nameShort: string;                // Abbreviated (for score)
  family: InstrumentFamily;

  // Notation
  defaultClefs: ClefType[];         // ['treble'] or ['treble', 'bass'] for piano
  transposition: number;            // Semitones (0 for concert pitch, 2 for Bb)
  writtenRange: PitchRange;
  soundingRange: PitchRange;

  // Audio
  soundfonts: {
    frontend: SoundfontReference;   // Smaller, web-optimized
    backend: SoundfontReference;    // Larger, high-quality
  };

  // UI
  iconName?: string;
  scoreOrder: number;               // Standard orchestral order
}

type InstrumentFamily =
  | 'woodwind' | 'brass' | 'strings' | 'percussion'
  | 'keyboard' | 'voice' | 'plucked' | 'synth';
```

### Initial Instrument Set

| Family | Instruments | Frontend SF | Backend SF |
|--------|-------------|-------------|------------|
| **Keyboard** | Piano | SplendidGrandPiano (2MB) | Salamander SFZ (500MB) |
| **Strings** | Violin, Viola, Cello, Bass | VSCO compressed (15MB) | VSCO full (300MB) |
| **Woodwinds** | Flute, Clarinet, Oboe, Bassoon, Sax | FreePats (20MB) | VPO (120MB) |
| **Brass** | Trumpet, Horn, Trombone, Tuba | FreePats (15MB) | VSCO (150MB) |
| **Percussion** | Drums, Xylophone, Timpani | FreePats (5MB) | MuldjordKit (400MB) |
| **Guitar** | Acoustic, Electric, Bass | FreePats (10MB) | FreePats full (500MB) |

---

## Soundfont Strategy

### Two-Tier Quality

| Tier | Use Case | Target Size | Quality |
|------|----------|-------------|---------|
| **Frontend** | Real-time playback | <50MB total | Good enough to inspire |
| **Backend** | Export/render | 2GB+ total | Production quality |

### Frontend Loading Strategy

1. **Startup**: Load piano only (~2MB)
2. **On-demand**: Load instrument when user adds track
3. **Cache**: Keep loaded instruments in memory
4. **Fallback**: Use piano for unknown instruments

```typescript
// packages/audio-bridge/src/instrumentLoader.ts

class InstrumentLoader {
  private loaded: Map<string, LoadedInstrument> = new Map();
  private loading: Map<string, Promise<LoadedInstrument>> = new Map();

  async load(instrumentId: string): Promise<LoadedInstrument> {
    // Return cached
    if (this.loaded.has(instrumentId)) {
      return this.loaded.get(instrumentId)!;
    }

    // Return in-progress load
    if (this.loading.has(instrumentId)) {
      return this.loading.get(instrumentId)!;
    }

    // Start new load
    const promise = this.doLoad(instrumentId);
    this.loading.set(instrumentId, promise);

    const instrument = await promise;
    this.loaded.set(instrumentId, instrument);
    this.loading.delete(instrumentId);

    return instrument;
  }
}
```

### Soundfont Sources

| Source | License | Best For |
|--------|---------|----------|
| **FreePats** | CC0 | Woodwinds, percussion, guitar |
| **VSCO 2 CE** | CC0 | Orchestral strings, brass |
| **VPO** | Mixed (CC0, CC-BY) | Full orchestra |
| **SplendidGrandPiano** | MIT | Frontend piano |
| **Salamander** | CC-BY | Backend piano |

---

## Frontend Architecture

### State Management

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (Web/Mobile)                    │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │                    Zustand Stores                       │ │
│  ├──────────────┬──────────────┬──────────────────────────┤ │
│  │ Composition  │ Editor       │ UI                       │ │
│  │ Store        │ Store        │ Store                    │ │
│  │              │              │                          │ │
│  │ - composition│ - selection  │ - showEditingPanel       │ │
│  │ - addElement │ - tool mode  │ - playbackState          │ │
│  │ - undo/redo  │ - duration   │ - theme                  │ │
│  └──────────────┴──────────────┴──────────────────────────┘ │
│                              │                               │
│  ┌───────────────────────────┴──────────────────────────┐   │
│  │                   Audio Bridge                        │   │
│  │         (Platform abstraction for playback)           │   │
│  └───────────────────────────────────────────────────────┘   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Component Architecture

```
App
├── NotationEditor (main workspace)
│   ├── Header (title, signatures, playback controls)
│   ├── ScoreView (VexFlow rendering)
│   │   └── Measure → StaveNote rendering
│   ├── EditingPanel (side panel for tools)
│   └── PianoKeyboard (input)
│
├── TrackPanel (future: track management)
├── Mixer (future: volume/pan per track)
└── InstrumentPicker (future: add instruments)
```

---

## Implementation Phases

### Phase A: Multi-Track Foundation
- Update types for multi-track
- Track selection in editor
- Multi-track score rendering
- Track panel UI

### Phase B: Clef System
- All clef types (treble, bass, alto, tenor, percussion)
- Pitch-to-position mapping per clef
- Clef changes mid-piece

### Phase C: Instrument Registry
- Create instrument definitions
- Instrument picker dialog
- Range validation
- Default clef/transposition

### Phase D: Transposition
- Concert pitch storage
- Display mode (concert vs transposed)
- Key signature adjustment
- Part extraction

### Phase E: Backend Services (Interface Phase)
- Define service interfaces
- Refactor current code to use interfaces
- Dependency injection setup
- Prepare for future extraction

### Phase F: Canonical Model (Parallel)
- Introduce MusicEvent types
- Create bidirectional converters
- Update MIDI import to use events
- Gradual migration

---

## Design Principles

1. **Events are truth** - Store events, derive notation
2. **Interfaces first** - Define contracts before implementations
3. **Lazy everything** - Load soundfonts, instruments, views on demand
4. **Quality matters** - Never sacrifice audio quality for convenience
5. **Modular by design** - Even if deployed as monolith
6. **Schema versioned** - All persisted data has version for migrations

---

## Open Questions

1. **Event editing UX** - Should users edit events directly, or always through notation?
   - *Recommendation*: Notation editing for most users, event view for power users

2. **Real-time collaboration** - CRDTs for events vs OT for operations?
   - *Deferred*: Not in current milestone

3. **Offline-first mobile** - How much to cache locally?
   - *Recommendation*: Compositions + last-used instruments

4. **AI integration points** - Where do AI services connect?
   - *Recommendation*: Transform events → events (harmonization, orchestration)
