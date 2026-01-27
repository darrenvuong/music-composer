# Phase 3: Basic Notation Editing - Context

**Gathered:** 2026-01-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can create and edit basic sheet music with traditional notation. This includes placing notes and rests on a staff, selecting durations, setting time/key signatures, and seeing real-time VexFlow rendering. Audio playback and creative input methods are separate phases.

**Requirements:** NOT-01, NOT-02, NOT-03, NOT-04
**Success Criteria:**
1. User can tap/click on staff to add notes and rests at different pitches
2. User can select note durations (whole, half, quarter, eighth, sixteenth) before placing notes
3. User can set time signature (4/4, 3/4, 6/8) and see correct measure divisions
4. User can set key signature and see correct accidentals displayed on staff
5. VexFlow renders notation that updates in real-time as user edits

</domain>

<decisions>
## Implementation Decisions

### Note Input Interaction
- Pitch determined by tap location on staff, snaps to nearest line/space
- Auto-advancing cursor: notes placed at cursor position, cursor moves to next beat automatically
- Visible insertion cursor shows where next note will appear
- Drag gesture supported on mobile: drag up/down while placing to fine-tune pitch

### Duration Selection UI
- Persistent toolbar at top or bottom of screen (always visible)
- Unified duration picker with note/rest toggle mode (one set of duration buttons, switch between note/rest)
- Dotted notes available via toggle (adds 50% to duration)
- Current duration indicated by highlighted button in toolbar

### Staff Layout & Navigation
- Responsive measure count: fit as many as screen allows, minimum 2 measures visible
- Wrap to new staff lines when content exceeds viewport (like traditional sheet music)
- Time signature and key signature controls in main toolbar
- Auto-add new measures when current measure is filled

### Editing Existing Notes
- Single tap to select an existing note (shows selection highlight)
- Drag selected note up/down to change pitch
- Delete button in toolbar (appears/activates when note is selected)
- Multi-select supported: tap multiple notes or drag to select range

### Claude's Discretion
- VexFlow rendering implementation details
- Exact toolbar layout and button sizing
- Selection highlight styling
- Cursor visual design
- Measure spacing and staff line thickness

</decisions>

<specifics>
## Specific Ideas

- Sheet music-style wrapping for natural reading flow
- Snap-to-staff behavior prevents pitch ambiguity
- Cursor position feedback gives users confidence about where notes will land
- Auto-measure creation removes friction from composition flow

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-basic-notation-editing*
*Context gathered: 2026-01-27*
