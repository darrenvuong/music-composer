# Phase 6: Export Capabilities - Context

**Gathered:** 2026-01-31
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can export their compositions in three formats: high-quality audio (MP3/WAV), MIDI files, and PDF sheet music. Audio rendering happens server-side with professional samples. Users can preview audio before downloading.

</domain>

<decisions>
## Implementation Decisions

### Audio Rendering
- Server-side rendering using FluidSynth + Salamander Grand Piano soundfont
- Piano only for v1 (other instruments in future phases)
- Formats: MP3 and WAV
- Quality options: let user choose (standard, high, studio)
- User can preview/play the rendered audio before downloading

### Export UX Flow
- Export dropdown button in header toolbar (not cluttering other options)
- Progress bar shown inline in dropdown while server renders
- Inline audio player for preview (play button + progress) in dropdown
- Download buttons for MP3/WAV after preview

### MIDI Export
- Round-trip compatible: export everything we can import
- Include: notes, tempo, dynamics (velocity), pedal events, tempo changes
- Preserve structure: each voice/part becomes separate MIDI track
- Full metadata: title, composer, time signature, key signature, copyright

### PDF Sheet Music
- Client-side generation from existing VexFlow rendering
- A4 page size (international standard)
- Full header: title, composer, tempo, key/time signature
- Layout matches screen display

### Claude's Discretion
- Exact dropdown styling and animation
- Audio quality preset values (bitrates)
- PDF margins and spacing
- Error handling and retry logic

</decisions>

<specifics>
## Specific Ideas

- User should be able to play the HQ audio before deciding to download
- FluidSynth + Salamander is the industry standard for free HQ piano (used by MuseScore)
- Export should feel non-intrusive - dropdown in header, not a separate page

</specifics>

<deferred>
## Deferred Ideas

- Additional instruments for HQ audio export (beyond piano) - future phase
- Sharing/social features (share link, embed) - separate phase
- Cloud storage of exports - after auth phase

</deferred>

---

*Phase: 06-export-capabilities*
*Context gathered: 2026-01-31*
