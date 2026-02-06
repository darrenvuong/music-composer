# Phase 10: Core Features Expansion - Context

**Gathered:** 2026-02-06
**Status:** Ready for planning

<domain>
## Phase Boundary

Add professional music production features: drum beat editor, piano roll view, stem export, and song sections with arrangement view. Skip native DAW format support (Ableton/Logic/FL) in favor of universal MIDI + audio export.

</domain>

<decisions>
## Implementation Decisions

### Editing Views Strategy
- Include BOTH piano roll and drum sequencer (implement one at a time)
- Same composition model renders to all views (notation, piano roll, drum sequencer)
- Per-track view choice — each track can be in notation OR piano roll independently
- Default view depends on instrument type (orchestral/piano → notation, synths/bass → piano roll)

### Drum Editor
- Step sequencer style (grid of on/off boxes, not piano roll rectangles)
- Both acoustic and electronic kits with kit selector (user picks kit, changes all sounds)
- Optional preset patterns — genre-based (Rock, Pop, Hip-hop, Jazz) users can start from
- Adjustable grid size — user can switch between 8/16/32 steps per bar
- Per-hit velocity control — click/drag to make individual hits louder/softer

### Piano Roll
- Full MIDI CC editing — velocity + pitch bend + mod wheel + sustain pedal lanes
- Note input: click to place note, drag right edge to resize duration
- Syncs with notation — edits in piano roll appear in notation view and vice versa

### Export (replacing native DAW formats)
- Skip native DAW formats (Ableton .als, Logic .logicx, FL Studio .flp) — too complex
- MIDI export — universal, works with all DAWs (already exists)
- MP3 export — single mixed file (already exists)
- Stem export (NEW) — separate audio file per track
- Stem format: user chooses WAV (lossless) or MP3 (compressed) at export time

### Song Sections & Arrangement
- Reusable sections — define "Chorus" once, use it multiple times in arrangement
- Works with all views — sections contain notes, viewable in notation or piano roll
- Drag blocks on timeline for arrangement (industry standard, like Ableton/Logic)
- Flexible section lengths — any number of bars (not restricted to 4/8/16)
- User-picked colors for sections — Verse = blue, Chorus = red, etc.

### Claude's Discretion
- Exact UI layout for drum sequencer grid
- How kit selector is presented (dropdown, modal, etc.)
- Piano roll zoom levels and scrolling behavior
- Arrangement view visual styling
- How to handle section boundaries during editing

</decisions>

<specifics>
## Specific Ideas

- Drum sequencer and piano roll should feel familiar to DAW users
- Sections feature should make editing repetitive parts easier — "change once, updates everywhere"
- Stem export enables professional workflows without needing complex DAW format support

</specifics>

<deferred>
## Deferred Ideas

- Native DAW format support (Ableton/Logic/FL) — too complex, MIDI + stems covers the use case
- Real-time collaboration — mentioned in original scope, defer to separate phase
- Volume automation — defer until core features solid

</deferred>

---

*Phase: 10-core-features-expansion*
*Context gathered: 2026-02-06*
