# Phase 2: Music Data Model & State - Context

**Gathered:** 2026-01-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Core data structures representing music (notes, rests, measures, time/key signatures) and state management with undo/redo history. This is the foundation that notation editing, playback, and creative input features build on. Does NOT include rendering (Phase 3) or playback (Phase 5).

</domain>

<decisions>
## Implementation Decisions

### Data Granularity
- **Smallest unit:** Individual notes and rests as separate objects
- **Chords:** Grouped in a Chord object containing Note objects (not flat list with shared timestamps)
- **Ties:** Tie property on notes (tieStart/tieEnd flags), rendering connects them visually
- **Tuplets:** Full tuplet support with any ratio (not just triplets) - tuplet container groups notes with ratio

### State Architecture
- **Undo/redo approach:** Command pattern - each action is a reversible command object
- **State management:** Zustand (lightweight, works well with React Native)
- **Immutability:** Pure immutable updates with spread operators (no Immer dependency)
- **History depth:** Limited to ~100 actions (cap history size, old actions dropped)

### Persistence Format
- **Primary format:** Hybrid - custom JSON schema internally, MusicXML export/import for interoperability
- **Local storage:** AsyncStorage (mobile) / localStorage (web) - simple key-value, each composition as JSON blob
- **Autosave:** Autosave to draft on change (debounced) + explicit save creates named "version"
- **Schema versioning:** Include version field in JSON for future migrations

### Multi-Track Model
- **Structure:** Full hybrid - Tracks contain Parts, Parts contain Voices (maximum flexibility)
- **Beginner experience:** Start with single track only visible, advanced features progressively disclosed
- **Tempo/time signature:** Global only (all tracks share same tempo and time signature)
- **Key signature:** Global concert key with per-track transposition offset for transposing instruments

### Claude's Discretion
- Exact JSON schema field names and structure
- Command pattern implementation details
- Debounce timing for autosave
- How progressive disclosure is triggered in UI

</decisions>

<specifics>
## Specific Ideas

- Full tuplet support chosen because limiting to triplets-only would feel arbitrary to users who want more complex rhythms
- Hybrid persistence (custom JSON + MusicXML) balances ease of implementation with industry interoperability
- Transposition offset approach allows showing Bb clarinet part in its transposed key while storing concert pitch internally

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-music-data-model-state*
*Context gathered: 2026-01-26*
