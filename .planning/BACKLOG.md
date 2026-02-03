# Feature Backlog

Future features and enhancements to implement. Items are added here when discovered during development but not immediately needed.

---

## Notation Rendering

### Glissando Detection and Rendering
**Priority:** Medium
**Discovered:** 2026-02-01
**Context:** MIDI transcription shows rapid chromatic runs as individual notes, which looks cluttered.

**Description:**
Detect rapid chromatic (semitone) runs in MIDI data and render them as glissando notation - a diagonal line connecting the start and end notes.

**MIDI Pattern:**
- Consecutive semitones (e.g., C-C#-D-D#-E)
- Very short durations (< 50ms each)
- Played in rapid succession (notes within ~20 ticks of each other)

**Notation:**
```
♩―――/―――♩  (diagonal line from start note to end note)
```

**Implementation Notes:**
- Add detection in `midi-transcriber` package
- Create new element type or annotation for glissando
- Render with VexFlow's `GlissandoNote` or custom SVG line

---

### Arpeggio (Rolled Chord) Detection and Rendering
**Priority:** Medium
**Discovered:** 2026-02-01
**Context:** MIDI transcription groups arpeggiated chords as simultaneous notes, losing the "rolled" effect.

**Description:**
Detect chord notes played in quick succession (rolled/arpeggiated) and render with the standard wavy vertical line notation.

**MIDI Pattern:**
- Notes forming a chord (same pitch classes across octaves, or standard chord intervals)
- Played sequentially with small gaps (~10-50 ticks between each)
- All notes have similar end times (sustain through the roll)

**Notation:**
```
𝄢♩
  ♩  (wavy vertical line to the left of the chord)
  ♩
```

**Implementation Notes:**
- Differentiate from regular chords (which have notes within ~10 ticks)
- Arpeggios have notes spaced ~20-100 ticks apart but ending together
- Add `arpeggio: true` flag to Chord type
- Render with VexFlow's arpeggio stroke

---

## Audio/Playback

(empty for now)

---

## Creative Input

(empty for now - humming accuracy tracked in Phase 9 roadmap)

---

## UI/UX

(empty for now)

---

## Performance

(empty for now)
