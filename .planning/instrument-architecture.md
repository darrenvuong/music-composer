# Instrument Architecture Plan

> Part of the Music Composer platform architecture. See [architecture.md](./architecture.md) for the full system design.

## Overview

A comprehensive multi-track, multi-instrument system enabling professional-quality music composition with proper notation, transposition, and playback.

This document focuses on **Layer 4 (Sound & Production)** of the five-layer architecture, with dependencies on **Layer 2 (Music Representation)** for the canonical data model.

## Key Constraints
- Users must be able to **edit notes** on any track
- Changes impact **frontend** (web/mobile) and **backend** (export/rendering)
- Two font tiers: high-quality (frontend), highest-quality (backend/export)
- Fonts will be added all at once (discuss when ready)

---

## Phase A: Multi-Track Foundation

### Goals
1. Support multiple tracks in a composition
2. Each track has its own instrument assignment
3. Users can select a track and edit notes on it
4. Render all tracks vertically in score view
5. Playback all tracks simultaneously

### Data Model Changes

#### packages/types/src/composition.ts

```typescript
// NEW: Instrument reference on track
interface Track {
  id: string;
  name: string;                    // e.g., "Violin I", "Piano"
  instrumentId: string;            // References InstrumentDefinition
  staves: Stave[];                 // Usually 1, piano has 2
  volume: number;                  // 0-1, for playback
  pan: number;                     // -1 to 1
  muted: boolean;
  solo: boolean;
}

interface Stave {
  id: string;
  clef: ClefType;
  voices: Voice[];
}

interface Voice {
  id: string;
  measures: Measure[];
}

// UPDATE: Composition now has multiple tracks
interface Composition {
  id: string;
  title: string;
  composer?: string;

  // Global settings
  tempo: number;
  timeSignature: TimeSignature;
  keySignature: KeySignature;

  // Multi-track
  tracks: Track[];

  // Score layout (future)
  scoreSettings?: ScoreSettings;

  // Events that span tracks
  tempoEvents?: TempoEvent[];
  rehearsalMarks?: RehearsalMark[];
}

type ClefType = 'treble' | 'bass' | 'alto' | 'tenor' | 'percussion';
```

### Store Changes

#### packages/music-engine/src/store/compositionStore.ts

```typescript
interface CompositionState {
  composition: Composition | null;

  // Track management
  addTrack: (instrumentId: string, name?: string) => string; // returns trackId
  removeTrack: (trackId: string) => void;
  reorderTracks: (trackIds: string[]) => void;
  updateTrack: (trackId: string, updates: Partial<Track>) => void;

  // Stave/Voice management
  addStaveToTrack: (trackId: string, clef: ClefType) => string;

  // Note editing (now track-aware)
  appendElement: (trackId: string, staveIndex: number, voiceIndex: number, element: NoteElement) => void;
  updateElementById: (elementId: string, updater: (el: NoteElement) => NoteElement) => void;
  deleteElementById: (elementId: string) => void;

  // Playback settings
  setTrackVolume: (trackId: string, volume: number) => void;
  setTrackPan: (trackId: string, pan: number) => void;
  setTrackMuted: (trackId: string, muted: boolean) => void;
  setTrackSolo: (trackId: string, solo: boolean) => void;
}
```

#### packages/music-engine/src/store/editorStore.ts

```typescript
interface EditorState {
  // Current selection context
  selectedTrackId: string | null;
  selectedStaveIndex: number;
  selectedVoiceIndex: number;
  selectedElementId: string | null;

  // Actions
  setSelectedTrack: (trackId: string) => void;
  setSelectedStave: (trackId: string, staveIndex: number) => void;
  // ... existing duration, rest mode, etc.
}
```

### Frontend Changes

#### Score Rendering (ScoreView.tsx)

```
Current:
┌─────────────────────────────┐
│ Single staff (treble clef)  │
│ ♩ ♩ ♩ ♩                      │
└─────────────────────────────┘

Target:
┌─────────────────────────────┐
│ Track 1: Violin (treble)    │
│ ♩ ♩ ♩ ♩                      │
├─────────────────────────────┤
│ Track 2: Cello (bass)       │
│ ♩ ♩ ♩ ♩                      │
├─────────────────────────────┤
│ Track 3: Piano (grand)      │
│ ♩ ♩ ♩ ♩  (treble)           │
│ ♩ ♩ ♩ ♩  (bass)             │
└─────────────────────────────┘
```

**Key rendering changes:**
1. Loop through `composition.tracks` instead of single track
2. For each track, render its staves with correct clef
3. Group measures into systems (rows) across all tracks
4. Handle staff click → route to selected track
5. Highlight selected track visually

#### Track Management UI

New component: `TrackPanel.tsx`
- List of tracks with instrument icons
- Click to select track (for editing)
- Mute/Solo/Volume per track
- Add track button → Instrument picker dialog
- Drag to reorder
- Delete track (with confirmation)

New component: `InstrumentPicker.tsx`
- Browse by family (Woodwind, Brass, Strings, etc.)
- Search by name
- Shows instrument details (range, transposition)
- Select → adds track with that instrument

#### Note Editing Flow

```
User clicks on staff
    ↓
Determine which track/stave was clicked (by Y position)
    ↓
If different from selected track:
    → Update selectedTrackId
    ↓
Convert click position to pitch (using that stave's clef)
    ↓
appendElement(selectedTrackId, staveIndex, voiceIndex, element)
    ↓
Re-render score
```

### Backend Changes

#### Rendering Service

The backend renders scores for PDF/PNG export. Must support:
- Multiple tracks/staves
- All clef types
- Higher-quality music fonts (discuss later)

#### Export Formats

- **PDF**: Full score, individual parts
- **MusicXML**: Standard interchange format (multi-track native)
- **MIDI**: Multi-track native

### Migration Strategy

**Existing compositions** (single track) need migration:

```typescript
function migrateComposition(old: OldComposition): Composition {
  return {
    ...old,
    tracks: [{
      id: generateId(),
      name: 'Piano',
      instrumentId: 'piano',
      staves: [{
        id: generateId(),
        clef: 'treble',
        voices: [{
          id: generateId(),
          measures: old.tracks[0].parts[0].voices[0].measures
        }]
      }],
      volume: 1,
      pan: 0,
      muted: false,
      solo: false,
    }]
  };
}
```

### File Changes Summary

| Package | Files | Changes |
|---------|-------|---------|
| `types` | `composition.ts` | Track, Stave, Voice, ClefType |
| `music-engine` | `compositionStore.ts` | Multi-track actions |
| `music-engine` | `editorStore.ts` | Track selection state |
| `music-engine` | `factories.ts` | createTrack, createStave |
| `web` | `ScoreView.tsx` | Multi-track rendering |
| `web` | `NotationEditor.tsx` | Track-aware editing |
| `web` | `TrackPanel.tsx` | NEW: Track management |
| `web` | `InstrumentPicker.tsx` | NEW: Add instrument |
| `backend` | `renderService.ts` | Multi-track PDF rendering |
| `midi-transcriber` | `toComposition.ts` | Multi-track import |
| `midi-exporter` | `index.ts` | Multi-track export |

---

## Phase B: Clef System

### Goals
1. Render bass, alto, tenor, percussion clefs
2. Correct pitch-to-staff-position mapping per clef
3. Clef changes mid-measure
4. Octave indicators (8va, 8vb)

### Clef Definitions

| Clef | Middle Line | Reference Pitch |
|------|-------------|-----------------|
| Treble | B4 | G4 on line 2 |
| Bass | D3 | F3 on line 4 |
| Alto | C4 | C4 on line 3 |
| Tenor | A3 | C4 on line 4 |
| Percussion | N/A | Non-pitched |

### Rendering Changes

```typescript
function pitchToStaffPosition(pitch: Pitch, clef: ClefType): number {
  // Returns line/space position (0 = top line, positive = down)
  const pitchMidi = pitchToMidi(pitch);

  switch (clef) {
    case 'treble':
      // B4 = line 3 (middle), each step = 0.5 lines
      return (71 - pitchMidi) / 2;
    case 'bass':
      // D3 = line 3 (middle)
      return (50 - pitchMidi) / 2;
    case 'alto':
      // C4 = line 3 (middle)
      return (60 - pitchMidi) / 2;
    case 'tenor':
      // A3 = line 3 (middle)
      return (57 - pitchMidi) / 2;
    default:
      return 0;
  }
}
```

### VexFlow Integration

```typescript
// VexFlow clef names
const CLEF_MAP: Record<ClefType, string> = {
  'treble': 'treble',
  'bass': 'bass',
  'alto': 'alto',
  'tenor': 'tenor',
  'percussion': 'percussion',
};

// When creating stave:
stave.addClef(CLEF_MAP[track.staves[staveIndex].clef]);
```

---

## Phase C: Instrument Registry

### Goals
1. Comprehensive instrument database
2. Add instrument dialog with families
3. Range validation
4. Default clef/transposition per instrument

### Instrument Schema

```typescript
// packages/types/src/instrument.ts

interface InstrumentDefinition {
  id: string;
  name: string;
  nameShort: string;
  family: InstrumentFamily;

  // Notation
  defaultClefs: ClefType[];
  transposition: number;        // Semitones (Bb instruments = 2)
  writtenRange: { low: Pitch; high: Pitch };
  soundingRange: { low: Pitch; high: Pitch };

  // Playback
  soundfontId: string;

  // UI
  iconName?: string;
}

type InstrumentFamily =
  | 'woodwind'
  | 'brass'
  | 'strings'
  | 'percussion'
  | 'keyboard'
  | 'voice'
  | 'plucked';
```

### Initial Instrument Library

See separate file: `instrument-library.ts` (to be created)

Minimum viable set (~30 instruments):
- Woodwind: Flute, Oboe, Clarinet (Bb), Bassoon, Alto Sax, Tenor Sax
- Brass: Trumpet (Bb), Horn (F), Trombone, Tuba
- Strings: Violin, Viola, Cello, Double Bass
- Percussion: Timpani, Snare, Bass Drum, Cymbals, Xylophone, Marimba
- Keyboard: Piano, Organ, Harpsichord
- Voice: Soprano, Alto, Tenor, Bass
- Plucked: Acoustic Guitar, Electric Guitar, Bass Guitar

---

## Phase D: Transposition

### Goals
1. Store all pitches in concert pitch
2. Display in concert or transposed (player's view)
3. Correct key signature for transposing instruments
4. Part extraction with proper transposition

### Implementation

```typescript
interface EditorState {
  // ...existing
  displayMode: 'concert' | 'transposed';
}

function getDisplayPitch(
  concertPitch: Pitch,
  instrument: InstrumentDefinition,
  displayMode: 'concert' | 'transposed'
): Pitch {
  if (displayMode === 'concert' || instrument.transposition === 0) {
    return concertPitch;
  }
  return transposePitch(concertPitch, instrument.transposition);
}
```

### Key Signature Adjustment

Bb Clarinet in a piece in C major:
- Concert key: C major (0 sharps/flats)
- Written key: D major (2 sharps)
- Transposition: +2 semitones

```typescript
function getTransposedKeySignature(
  concertKey: KeySignature,
  transposition: number
): KeySignature {
  // Each semitone up = +7 fifths mod 12 on circle of fifths
  // Simplified: handle common transpositions
  const fifthsAdjustment = transpositionToFifths(transposition);
  return {
    fifths: (concertKey.fifths + fifthsAdjustment + 12) % 12 - 6,
    mode: concertKey.mode,
  };
}
```

---

## Phase E: Grand Staff & Bracketing

### Goals
1. Brace for piano/organ (connects staves)
2. Bracket for instrument families
3. Proper vertical spacing
4. Standard score order

### Score Order (Top to Bottom)
1. Woodwinds (bracketed)
2. Brass (bracketed)
3. Percussion
4. Voices (bracketed if choir)
5. Solo instruments
6. Strings (bracketed)

### Bracketing Types
- **Brace** `{` : Piano, organ, harp (multiple staves, one player)
- **Bracket** `[` : Instrument family groups
- **None**: Single instruments

---

## Phase F: Mixer & Playback

### Goals
1. Per-track volume, pan, mute, solo
2. Visual mixer UI
3. Expanded soundfont library
4. Articulation differentiation in playback

### Mixer Component

```
┌─────────────────────────────────────────┐
│ MIXER                                    │
├──────┬──────┬──────┬──────┬──────┬──────┤
│ Vln  │ Vla  │ Vcl  │ Pno  │ Fl   │ Mstr │
│  │   │  │   │  │   │  │   │  │   │  │   │
│  █   │  █   │  █   │  █   │  █   │  █   │ ← Volume
│  █   │  █   │  █   │  █   │  █   │  █   │
│  │   │  │   │  │   │  │   │  │   │  │   │
│ [M]  │ [M]  │ [M]  │ [M]  │ [M]  │      │ ← Mute
│ [S]  │ [S]  │ [S]  │ [S]  │ [S]  │      │ ← Solo
│ ──●──│ ──●──│ ──●──│ ──●──│ ──●──│ ──●──│ ← Pan
└──────┴──────┴──────┴──────┴──────┴──────┘
```

---

## Phase G: Advanced Notation

Future enhancements (post-MVP):
- Cue notes
- Divisi
- Ossia passages
- Multi-rest bars
- Rehearsal marks
- Chord symbols
- Lyrics

---

## Font Strategy

### Notation Fonts (SMuFL Standard)

| Tier | Font | Use Case | License |
|------|------|----------|---------|
| **Frontend** | VexFlow bundled (Bravura subset) | Interactive editing | OFL |
| **Backend** | Bravura OTF (full) | PDF/print export | OFL |
| **Text** | Academico | Titles, dynamics, tempo | OFL |

**Decision**: Use VexFlow's bundled fonts for frontend (already SMuFL-compliant). Add full Bravura OTF for backend high-quality export.

---

## Soundfont Strategy

### Two-Tier Quality System

| Tier | Purpose | Target Size | Sources |
|------|---------|-------------|---------|
| **Frontend** | Real-time playback | <50MB total (lazy-loaded) | smplr, FreePats compressed |
| **Backend** | Production export | 2GB+ | Salamander, VSCO, VPO |

### Frontend Instruments (Web-Optimized)

| Category | Instrument | Source | Size |
|----------|------------|--------|------|
| **Piano** | Grand Piano | SplendidGrandPiano (smplr) | 2MB |
| **Guitar** | Steel Acoustic | FreePats (small) SF2 | 2.7MB |
| **Bass** | Electric Bass | FreePats SF2 | 2.5MB |
| **Woodwinds** | Clarinet | FreePats SF2 | 6.7MB |
| **Woodwinds** | Tenor Sax | FreePats (small) SF2 | 6.5MB |
| **Percussion** | Xylophone | FreePats SF2 | 1.7MB |
| **Organ** | Drawbar Organ | FreePats SF2 | 5.8MB |
| **Electric Percussion** | Synth Drums | FreePats SF2 | 1MB |

**Total estimated**: ~30MB (lazy-loaded per instrument)

### Backend Instruments (High-Quality)

| Category | Instrument | Source | Size |
|----------|------------|--------|------|
| **Piano** | Salamander Grand | SFZ + 48kHz samples | 500MB |
| **Strings** | Violin, Viola, Cello, Bass | VSCO 2 CE + VPO | 300MB |
| **Brass** | Trumpet, Horn, Trombone, Tuba | VSCO 2 CE | 150MB |
| **Woodwinds** | Flute, Oboe, Clarinet, Bassoon | VPO | 120MB |
| **Percussion** | Full Kit + Orchestral | MuldjordKit + VPO | 400MB |
| **Guitar** | Electric + Acoustic | FreePats full | 500MB |

**Total estimated**: ~2GB

### Loading Strategy

**Frontend (Web)**:
1. **Startup**: Load piano immediately (~2MB)
2. **On-demand**: Load instrument when track added
3. **Cache**: Keep loaded instruments in memory
4. **Fallback**: Use piano sound for unknown instruments

**Frontend (Mobile)**:
- Can bundle more instruments upfront (decision deferred)
- Use compressed SF2 format

**Backend**:
- Docker container with all soundfonts pre-loaded
- sfizz for SFZ format (highest quality)
- FluidSynth fallback for SF2

### License Summary

| Source | License | Attribution Required |
|--------|---------|---------------------|
| FreePats | CC0 | No |
| VSCO 2 CE | CC0 | No |
| VPO | Mixed (CC0, CC-BY-SA) | Check per instrument |
| Salamander | CC-BY | Yes (backend only) |
| MuldjordKit | CC-BY | Yes (backend only) |
| smplr/Splendid | MIT | No |

---

## Next Steps

### Completed
- [x] Font strategy decided (VexFlow bundled + Bravura for backend)
- [x] Soundfont strategy decided (two-tier: FreePats compressed for frontend, full quality for backend)
- [x] Overall architecture documented (see architecture.md)

### Ready to Implement
1. [ ] **Phase A: Multi-Track Foundation**
   - [ ] Update Track type with instrumentId, staves structure
   - [ ] Create InstrumentDefinition type
   - [ ] Update compositionStore for multi-track operations
   - [ ] Update editorStore for track selection
   - [ ] Multi-track ScoreView rendering
   - [ ] TrackPanel component
   - [ ] Track-aware note editing

2. [ ] **Backend Service Interfaces**
   - [ ] Define IAudioService, INotationService, IInstrumentService
   - [ ] Refactor exportService to use interfaces
   - [ ] Set up dependency injection
   - [ ] Track-aware note editing
