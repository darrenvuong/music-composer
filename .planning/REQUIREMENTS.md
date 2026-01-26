# Requirements: Music Composer App

**Defined:** 2025-01-25
**Core Value:** Anyone can create music they can hear and share — the app transforms any input (notation, humming, tapping) into playable sheet music with real instrumental sounds.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Notation

- [ ] **NOT-01**: User can input notes and rests on sheet music via tap/click
- [ ] **NOT-02**: User can select note durations (whole, half, quarter, eighth, sixteenth)
- [ ] **NOT-03**: User can set and change time signatures
- [ ] **NOT-04**: User can set and change key signatures
- [ ] **NOT-05**: User can add articulations (staccato, accent, tenuto, fermata)
- [ ] **NOT-06**: User can add dynamics markings (pp, p, mp, mf, f, ff, crescendo, diminuendo)
- [ ] **NOT-07**: User can undo and redo editing actions

### Playback

- [ ] **PLAY-01**: User can play, pause, and stop composition playback
- [ ] **PLAY-02**: User can adjust tempo (BPM) before and during playback
- [ ] **PLAY-03**: User can enable/disable metronome during playback and recording
- [ ] **PLAY-04**: User can see visual cursor showing current playback position on sheet

### Creative Input

- [ ] **CREA-01**: User can record humming/singing and have it converted to notation
- [ ] **CREA-02**: User can tap rhythms and have them converted to notation
- [ ] **CREA-03**: User can input notes via on-screen virtual piano keyboard

### Instruments

- [ ] **INST-01**: User can select instruments for each track/part
- [ ] **INST-02**: Playback renders with realistic instrument sounds
- [ ] **INST-03**: Free tier includes 2 instruments (piano + one other)
- [ ] **INST-04**: Paid tier unlocks full instrument library (25-30 instruments)

### Accounts

- [ ] **ACCT-01**: User can sign up with email and password
- [ ] **ACCT-02**: User can reset password via email link
- [ ] **ACCT-03**: User compositions automatically sync across devices
- [ ] **ACCT-04**: System enforces free tier limits (3 sheets, 2 instruments, limited notes per sheet)
- [ ] **ACCT-05**: User can upgrade to paid tier to remove limits

### Export

- [ ] **EXPRT-01**: User can export composition as audio file (MP3/WAV) — free tier
- [ ] **EXPRT-02**: User can export composition as MIDI file — paid tier
- [ ] **EXPRT-03**: User can export sheet music as PDF — paid tier

### Platform

- [ ] **PLAT-01**: App works in modern web browsers (Chrome, Safari, Firefox, Edge)
- [ ] **PLAT-02**: App works on iOS devices (iPhone, iPad)
- [ ] **PLAT-03**: App works on Android devices
- [ ] **PLAT-04**: Core codebase shared across all platforms

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### AI Composition

- **AI-01**: User can auto-harmonize a melody (add chords)
- **AI-02**: User can get chord progression suggestions
- **AI-03**: User can get melody completion suggestions
- **AI-04**: User can apply style transfer (make it "jazzy", "classical", etc.)

### Collaboration

- **COLLAB-01**: User can share composition via link for viewing
- **COLLAB-02**: Multiple users can edit same composition simultaneously
- **COLLAB-03**: User can see collaborators' cursors in real-time
- **COLLAB-04**: User can add comments on specific measures

### Learning

- **LEARN-01**: User can access interactive music theory tutorials
- **LEARN-02**: User can complete guided composition exercises
- **LEARN-03**: App provides contextual music theory hints

### Advanced Playback

- **ADVPLAY-01**: User can adjust per-track volume, pan, and EQ
- **ADVPLAY-02**: Playback includes humanization (slight timing/velocity variation)
- **ADVPLAY-03**: User can apply swing/groove settings

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Desktop native app | Web + mobile covers all platforms; desktop users use web |
| DAW-level audio production | Different product category (GarageBand/Logic territory) |
| Advanced engraving/publishing | Niche professional need; "good enough" for 95% of users |
| Video sync/film scoring | Niche feature for film composers, not target users |
| Plugin/extension system | Premature complexity; wait for core product maturity |
| Social network features | Scope creep; sharing links sufficient without profiles/feeds |
| OAuth/social login | Email/password sufficient for v1; add in v2 if requested |
| Offline-first mode | Cloud-first architecture; basic offline editing can come later |
| MIDI keyboard hardware input | v2 feature; focus on accessible inputs (humming, tapping) first |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| NOT-01 | Phase 3 | Pending |
| NOT-02 | Phase 3 | Pending |
| NOT-03 | Phase 3 | Pending |
| NOT-04 | Phase 3 | Pending |
| NOT-05 | Phase 4 | Pending |
| NOT-06 | Phase 4 | Pending |
| NOT-07 | Phase 4 | Pending |
| PLAY-01 | Phase 5 | Pending |
| PLAY-02 | Phase 5 | Pending |
| PLAY-03 | Phase 5 | Pending |
| PLAY-04 | Phase 5 | Pending |
| CREA-01 | Phase 7 | Pending |
| CREA-02 | Phase 7 | Pending |
| CREA-03 | Phase 7 | Pending |
| INST-01 | Phase 5 | Pending |
| INST-02 | Phase 5 | Pending |
| INST-03 | Phase 8 | Pending |
| INST-04 | Phase 8 | Pending |
| ACCT-01 | Phase 6 | Pending |
| ACCT-02 | Phase 6 | Pending |
| ACCT-03 | Phase 6 | Pending |
| ACCT-04 | Phase 8 | Pending |
| ACCT-05 | Phase 8 | Pending |
| EXPRT-01 | Phase 9 | Pending |
| EXPRT-02 | Phase 9 | Pending |
| EXPRT-03 | Phase 9 | Pending |
| PLAT-01 | Phase 10 | Pending |
| PLAT-02 | Phase 10 | Pending |
| PLAT-03 | Phase 10 | Pending |
| PLAT-04 | Phase 1 | Complete |

**Coverage:**
- v1 requirements: 30 total
- Mapped to phases: 30 (100% coverage)
- Unmapped: 0

---
*Requirements defined: 2025-01-25*
*Last updated: 2026-01-25 after roadmap creation*
