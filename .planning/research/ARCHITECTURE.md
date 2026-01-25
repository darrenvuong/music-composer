# Architecture Research: Cross-Platform Music Composition App

**Research Date:** 2025-01-25
**Milestone:** Greenfield
**Context:** How are cross-platform music composition apps typically architected?

---

## Executive Summary

A cross-platform music composition app requires careful separation of concerns across multiple layers: **presentation** (cross-platform UI), **core logic** (music engine, notation, MIDI), **services** (audio, transcription), and **backend** (storage, auth, sync). The music engine and data model form the foundation—everything else interfaces with them.

**Recommended Architecture:** Layered monorepo with shared core logic, platform-specific audio/UI adapters, and cloud backend for sync and premium features.

---

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT APPS                               │
├─────────────────────────────────────────────────────────────────┤
│  ┌───────────┐    ┌───────────┐    ┌───────────┐               │
│  │    Web    │    │    iOS    │    │  Android  │               │
│  │  (React)  │    │  (React   │    │  (React   │               │
│  │           │    │  Native)  │    │  Native)  │               │
│  └─────┬─────┘    └─────┬─────┘    └─────┬─────┘               │
│        │                │                │                      │
│        └────────────────┼────────────────┘                      │
│                         ▼                                        │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              SHARED CORE (TypeScript/JavaScript)            ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐   ││
│  │  │ Music Data  │ │  Notation   │ │  MIDI Processing    │   ││
│  │  │   Model     │ │   Engine    │ │  & Conversion       │   ││
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘   ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐   ││
│  │  │   State     │ │  Export     │ │  Music Theory       │   ││
│  │  │ Management  │ │  Services   │ │  Utilities          │   ││
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘   ││
│  └─────────────────────────────────────────────────────────────┘│
│                         │                                        │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │           PLATFORM ADAPTERS (Platform-Specific)             ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐   ││
│  │  │ Web Audio   │ │ iOS Audio   │ │ Android Audio       │   ││
│  │  │ Adapter     │ │ (AVAudio)   │ │ (Oboe/ExoPlayer)    │   ││
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘   ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐   ││
│  │  │ Web Storage │ │ iOS Storage │ │ Android Storage     │   ││
│  │  │ (IndexedDB) │ │ (CoreData)  │ │ (Room/SQLite)       │   ││
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘   ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      BACKEND SERVICES                            │
├─────────────────────────────────────────────────────────────────┤
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────┐   │
│  │     Auth      │  │  Composition  │  │   Audio/Asset     │   │
│  │   Service     │  │    Storage    │  │    Storage        │   │
│  │  (Supabase)   │  │  (PostgreSQL) │  │   (S3/Firebase)   │   │
│  └───────────────┘  └───────────────┘  └───────────────────┘   │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────┐   │
│  │   Freemium    │  │  AI Services  │  │   Export/Render   │   │
│  │    Limits     │  │ (Transcription│  │    Service        │   │
│  │   Tracking    │  │  Harmonize)   │  │  (Heavy compute)  │   │
│  └───────────────┘  └───────────────┘  └───────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Components

### 2.1 Music Data Model

**Purpose:** The canonical representation of a musical composition. Everything else reads from or writes to this model.

**Key Entities:**

```typescript
// Composition (top-level document)
interface Composition {
  id: string;
  metadata: CompositionMetadata;
  tracks: Track[];
  tempo: TempoMap;        // BPM changes over time
  timeSignatures: TimeSignatureMap;
  keySignatures: KeySignatureMap;
}

// Track (one instrument/voice)
interface Track {
  id: string;
  instrument: Instrument;
  measures: Measure[];
  volume: number;         // 0-100
  pan: number;            // -100 to 100
  muted: boolean;
  solo: boolean;
}

// Measure (bar)
interface Measure {
  id: string;
  number: number;
  notes: Note[];
  timeSignature?: TimeSignature;  // Override for this measure
  keySignature?: KeySignature;    // Override for this measure
}

// Note (atomic musical event)
interface Note {
  id: string;
  pitch: Pitch;           // MIDI number + enharmonic preference
  duration: Duration;     // { beats: number, type: 'whole'|'half'|'quarter'|... }
  startBeat: number;      // Position within measure
  velocity: number;       // 0-127 (MIDI velocity)
  articulations: Articulation[];
  ties: TieInfo | null;
}
```

**Critical Design Decisions:**
- **Immutable operations:** All edits create new versions (enables undo/redo, collaboration)
- **Normalize IDs:** Everything has stable IDs for sync and collaboration
- **Store both MIDI and enharmonic:** Pitch has MIDI number AND preferred accidental (C# vs Db)
- **Explicit timing:** Beat positions, not milliseconds (tempo-independent)

**Boundary:** The data model knows nothing about rendering, audio, or storage. Pure data.

---

### 2.2 Notation Engine

**Purpose:** Renders the music data model into visual notation (sheet music).

**Responsibilities:**
- Layout calculation (where notes go on the page)
- Staff rendering (lines, clefs, key/time signatures)
- Note rendering (noteheads, stems, beams, flags)
- Articulation and dynamic marks
- Responsive layout for different screen sizes

**Recommended Approach:** Use VexFlow (established library) rather than building from scratch.

```
Music Data Model
      │
      ▼
┌─────────────────┐
│ Layout Engine   │  ← Calculates positions, spacing
├─────────────────┤
│ - Measure layout│
│ - Note spacing  │
│ - Beam grouping │
│ - Line breaks   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Renderer        │  ← Draws to canvas/SVG
├─────────────────┤
│ - VexFlow       │
│ - Canvas output │
│ - SVG output    │
└─────────────────┘
         │
         ▼
    Visual Output
```

**Boundary:** Notation engine reads data model, outputs visual representation. Does not modify data.

---

### 2.3 Audio Engine

**Purpose:** Converts music data into audible sound via MIDI synthesis.

**Data Flow:**

```
Music Data Model
      │
      ▼
┌─────────────────┐
│ MIDI Generator  │  ← Converts notes to MIDI events
├─────────────────┤
│ - Note on/off   │
│ - Timing        │
│ - Velocity      │
│ - CC events     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ MIDI Scheduler  │  ← Schedules events against audio clock
├─────────────────┤
│ - Tempo sync    │
│ - Lookahead     │
│ - Latency comp  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Synthesizer     │  ← Renders MIDI to audio
├─────────────────┤
│ - SoundFont     │
│ - Sample player │
│ - Mixer         │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Audio Output    │  ← Platform-specific
├─────────────────┤
│ - Web Audio API │
│ - AVAudioEngine │
│ - Oboe          │
└─────────────────┘
```

**Platform Adapters:**

| Platform | Primary API | Low-Latency Option |
|----------|-------------|-------------------|
| Web | Web Audio API + Tone.js | N/A (limited by browser) |
| iOS | AVAudioEngine | AVAudioUnit |
| Android | ExoPlayer | Oboe (native) |

**Boundary:** Audio engine reads data model and MIDI events, outputs audio. Platform adapters abstract platform differences.

---

### 2.4 Audio Transcription Service

**Purpose:** Converts audio input (humming) to music data.

**Data Flow:**

```
Microphone Input
      │
      ▼
┌─────────────────┐
│ Audio Capture   │  ← Platform-specific mic access
├─────────────────┤
│ - Web: getUserMedia │
│ - iOS: AVAudioEngine│
│ - Android: AudioRecord│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Preprocessing   │  ← Clean audio for analysis
├─────────────────┤
│ - Noise gate    │
│ - High-pass filter│
│ - Voice isolation│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Pitch Detection │  ← Core ML/algorithm
├─────────────────┤
│ - Pitchy (simple)│
│ - ML model (advanced)│
│ - Confidence scores│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Note Quantizer  │  ← Snap to musical grid
├─────────────────┤
│ - Key detection │
│ - Scale snapping│
│ - Rhythm grid   │
└────────┬────────┘
         │
         ▼
    Music Data Model
```

**Processing Location:**
- **On-device:** Basic pitch detection (real-time feedback)
- **Cloud:** Complex transcription, rhythm analysis, AI enhancement

**Boundary:** Transcription service produces music data model entities. UI handles correction workflow.

---

### 2.5 State Management

**Purpose:** Manages application state across the app, enabling undo/redo, sync, and reactivity.

**Recommended:** Zustand or Redux Toolkit

**State Slices:**

```typescript
interface AppState {
  // Current composition being edited
  composition: Composition;

  // Edit history for undo/redo
  history: {
    past: Composition[];
    future: Composition[];
  };

  // Playback state
  playback: {
    isPlaying: boolean;
    currentBeat: number;
    tempo: number;
  };

  // Selection state
  selection: {
    selectedNotes: string[];
    selectedMeasures: string[];
  };

  // UI state
  ui: {
    zoom: number;
    viewMode: 'notation' | 'piano-roll';
    activeTool: 'select' | 'note' | 'rest';
  };

  // User state
  user: {
    id: string;
    tier: 'free' | 'premium';
    compositionCount: number;
  };
}
```

**Key Patterns:**
- **Immutable updates:** Never mutate state directly
- **Action creators:** All state changes through defined actions
- **Selectors:** Computed views of state for components
- **Persistence:** Auto-save to local storage + cloud sync

---

### 2.6 Export Services

**Purpose:** Convert compositions to various output formats.

**Supported Exports:**

| Format | Implementation | Location |
|--------|----------------|----------|
| Audio (MP3/WAV) | Render MIDI + encode | Client or server |
| MIDI | midi-writer-js | Client |
| MusicXML | Custom converter | Client |
| PDF | VexFlow → SVG → PDF | Client or server |
| Project file | JSON serialization | Client |

**Server-Side for:**
- Large compositions (memory limits on mobile)
- High-quality audio rendering
- Batch export

---

## 3. Backend Architecture

### 3.1 Services Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        API GATEWAY                               │
│                    (Express/Fastify)                            │
└──────────────────────────┬──────────────────────────────────────┘
                           │
    ┌──────────────────────┼──────────────────────┐
    │                      │                      │
    ▼                      ▼                      ▼
┌────────────┐      ┌────────────┐      ┌────────────────┐
│   Auth     │      │ Composition│      │   AI Services  │
│  Service   │      │  Service   │      │   (Optional)   │
├────────────┤      ├────────────┤      ├────────────────┤
│ Supabase   │      │ CRUD ops   │      │ Transcription  │
│ Auth       │      │ Versioning │      │ Harmonization  │
│ JWT tokens │      │ Sharing    │      │ ML inference   │
└──────┬─────┘      └──────┬─────┘      └───────┬────────┘
       │                   │                    │
       ▼                   ▼                    ▼
┌────────────┐      ┌────────────┐      ┌────────────────┐
│ User DB    │      │Composition │      │   ML Model     │
│(PostgreSQL)│      │    DB      │      │   Storage      │
└────────────┘      │(PostgreSQL)│      │    (S3)        │
                    └────────────┘      └────────────────┘
```

### 3.2 Database Schema (Simplified)

```sql
-- Users (managed by Supabase Auth)
users (
  id UUID PRIMARY KEY,
  email VARCHAR,
  tier ENUM('free', 'premium'),
  created_at TIMESTAMP,
  subscription_expires_at TIMESTAMP
)

-- Compositions
compositions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  title VARCHAR,
  data JSONB,              -- Full composition data
  version INTEGER,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  is_public BOOLEAN
)

-- Composition versions (for history)
composition_versions (
  id UUID PRIMARY KEY,
  composition_id UUID REFERENCES compositions(id),
  data JSONB,
  version INTEGER,
  created_at TIMESTAMP
)

-- Usage tracking (for freemium limits)
usage_tracking (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  action ENUM('create_composition', 'export_audio', 'transcribe'),
  count INTEGER,
  period_start DATE
)
```

### 3.3 Asset Storage

**Audio samples (SoundFonts):**
- Storage: S3 or Firebase Storage
- CDN: CloudFront or Firebase CDN
- Strategy: Lazy loading by instrument

**Exported audio files:**
- Storage: S3 (user bucket)
- Lifecycle: Auto-delete after 7 days (regenerate on demand)

---

## 4. Data Flow Diagrams

### 4.1 Note Input Flow

```
User taps note on staff
         │
         ▼
┌─────────────────┐
│  UI Component   │  Captures touch/click position
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Position→Pitch  │  Converts Y coordinate to pitch
│   Calculator    │  Accounts for clef, key signature
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ State Action    │  dispatch(addNote({ pitch, measure, beat }))
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  State Reducer  │  Immutably adds note to composition
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐ ┌────────┐
│Notation│ │ Audio  │  Both subscribe to state changes
│Re-render│ │Preview │  Notation shows note, audio plays note
└────────┘ └────────┘
```

### 4.2 Humming Transcription Flow

```
User taps "Record" button
         │
         ▼
┌─────────────────┐
│  Start Audio    │  Request mic permission, start capture
│    Capture      │
└────────┬────────┘
         │ (streaming audio chunks)
         ▼
┌─────────────────┐
│  Real-time      │  Show live pitch feedback
│  Pitch Display  │  (visual tuner)
└────────┬────────┘
         │
User taps "Stop"
         │
         ▼
┌─────────────────┐
│   Send to       │  For complex processing
│   AI Service    │  (or process locally for simple)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Receive Notes  │  Array of { pitch, duration, confidence }
│  with Confidence│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Show Review    │  Display transcribed notes
│     UI          │  Highlight low-confidence notes
└────────┬────────┘
         │
User confirms/edits
         │
         ▼
┌─────────────────┐
│  Add to         │  Merge into composition
│  Composition    │
└─────────────────┘
```

### 4.3 Playback Flow

```
User taps "Play"
         │
         ▼
┌─────────────────┐
│  State Action   │  dispatch(startPlayback())
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  MIDI Generator │  Convert composition → MIDI events
│                 │  Schedule against audio clock
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Audio Engine   │
├─────────────────┤
│ Scheduler starts│  Uses lookahead for timing accuracy
│ reading events  │
└────────┬────────┘
         │
         ├──────────────────────┐
         │                      │
         ▼                      ▼
┌─────────────────┐    ┌─────────────────┐
│  Synthesizer    │    │  UI Updates     │
│  plays notes    │    │  cursor position│
└─────────────────┘    └─────────────────┘
```

---

## 5. Suggested Build Order

Based on dependencies between components:

### Phase 1: Foundation
**Goal:** Core data model and basic editing

1. **Music Data Model** ← Everything depends on this
   - Define TypeScript interfaces
   - Implement serialization/deserialization
   - Add validation

2. **State Management Setup**
   - Configure Zustand/Redux
   - Implement basic actions (add/remove/edit note)
   - Add undo/redo

3. **Basic Notation Rendering**
   - Integrate VexFlow
   - Render static composition
   - Basic staff + notes only

**Dependencies:** None (foundational)
**Deliverable:** Can create, edit, and see a simple melody

### Phase 2: Playback
**Goal:** Hear what you've created

1. **MIDI Generation**
   - Convert data model to MIDI events
   - Tempo and timing calculation

2. **Audio Engine (Web first)**
   - Integrate Tone.js
   - Basic SoundFont player
   - Play/pause/stop controls

3. **Playback Cursor**
   - Sync visual cursor with audio
   - Highlight current measure

**Dependencies:** Phase 1 (data model, notation)
**Deliverable:** Play back a composition with piano sound

### Phase 3: Platform Foundation
**Goal:** Cross-platform infrastructure

1. **React Native Setup**
   - Configure monorepo (web + mobile)
   - Share core logic packages

2. **Platform Audio Adapters**
   - iOS: AVAudioEngine integration
   - Android: Oboe or ExoPlayer integration

3. **Touch Input Handling**
   - Mobile note entry
   - Pinch-to-zoom, pan

**Dependencies:** Phase 2 (web working first)
**Deliverable:** Same app works on web, iOS, Android

### Phase 4: Backend & Auth
**Goal:** Save compositions to cloud

1. **Backend Setup**
   - Express/Fastify API
   - PostgreSQL database
   - Supabase Auth integration

2. **Composition Storage**
   - Save/load API
   - Versioning

3. **Client Sync**
   - Auto-save
   - Conflict detection
   - Offline queue

**Dependencies:** Phase 3 (apps working)
**Deliverable:** Compositions sync across devices

### Phase 5: Creative Input
**Goal:** Humming and tapping transcription

1. **Audio Capture**
   - Cross-platform mic access
   - Audio preprocessing

2. **Pitch Detection**
   - Integrate Pitchy or similar
   - Real-time feedback

3. **Transcription UI**
   - Recording interface
   - Review and correction workflow

**Dependencies:** Phase 4 (data storage for transcribed content)
**Deliverable:** Hum a melody, see it as notation

### Phase 6: Freemium & Polish
**Goal:** Launch-ready product

1. **Freemium Limits**
   - Usage tracking
   - Limit enforcement
   - Upgrade prompts

2. **Export Features**
   - Audio export (MP3/WAV)
   - MIDI export
   - PDF export

3. **Instruments Library**
   - Additional SoundFonts
   - Lazy loading
   - Instrument picker UI

**Dependencies:** Phase 5 (feature-complete)
**Deliverable:** Launch-ready freemium app

---

## 6. Component Boundary Summary

| Component | Inputs | Outputs | Depends On |
|-----------|--------|---------|------------|
| Music Data Model | Actions | State updates | None |
| Notation Engine | Data model | Visual rendering | Data model |
| Audio Engine | Data model, MIDI | Audio output | Data model |
| Transcription | Audio input | Note data | Data model |
| State Manager | Actions | State | Data model |
| Platform Adapters | Abstract calls | Platform APIs | Core logic |
| Backend API | HTTP requests | JSON responses | Database |
| Export Services | Data model | Files (audio, PDF, MIDI) | Data model, Audio engine |

---

## 7. Key Architecture Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Cross-platform framework | React Native + Web | Largest code sharing, strong audio ecosystem |
| Notation library | VexFlow | Industry standard, actively maintained |
| Audio on web | Tone.js + Web Audio | Best web audio abstraction |
| State management | Zustand | Simpler than Redux, sufficient for music app |
| Backend | Node.js + PostgreSQL | JavaScript full-stack, robust relational DB |
| Auth | Supabase Auth | Easy setup, handles JWT, social login |
| Asset storage | S3 + CloudFront | Industry standard, global CDN |
| Data format | JSON (compositions) | Easy to work with, JSONB in PostgreSQL |

---

## 8. Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Audio latency varies by platform | Define latency budget, test early, platform-specific optimizations |
| VexFlow learning curve | Allocate time for team ramp-up, consider simpler initial rendering |
| Transcription accuracy | Design correction UI as first-class feature, set realistic expectations |
| Large SoundFont files | Lazy loading, CDN caching, compressed formats |
| Sync conflicts | Use versioning, detect conflicts, show resolution UI |
| State complexity | Keep data model flat, use selectors for computed state |

---

## References

- VexFlow: https://www.vexflow.com/
- Tone.js: https://tonejs.github.io/
- Web Audio API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- React Native: https://reactnative.dev/
- Zustand: https://github.com/pmndrs/zustand
- Supabase: https://supabase.com/

---

**Document Status:** Complete
**Next Review:** Before roadmap creation
