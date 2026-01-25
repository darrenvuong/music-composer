# Music Composer App

## What This Is

A cross-platform music composition app (web, iOS, Android) that makes music creation accessible to everyone — from people with no musical training to professional composers. Users create and edit sheet music, select instruments, and hear their compositions played back with realistic instrumental sounds. Creative input methods like humming and rhythm tapping let non-musicians generate notation without understanding traditional music theory.

## Core Value

Anyone can create music they can hear and share — the app transforms any input (notation, humming, tapping) into playable sheet music with real instrumental sounds.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] User can create and edit sheet music with traditional notation
- [ ] User can select instruments for each part/track
- [ ] Music engine converts sheet music to MIDI and renders instrumental audio
- [ ] User can play back their composition and hear it with selected instruments
- [ ] User can generate sheet music by humming a melody (audio transcription)
- [ ] User can generate sheet music by tapping rhythms
- [ ] User must create an account to use the app
- [ ] Free tier: 3 sheets, 2 instruments per sheet, limited notes per sheet
- [ ] Paid tier: Unlimited sheets, unlimited notes, all instruments unlocked
- [ ] User can export audio (MP3/WAV) — free tier
- [ ] User can export MIDI file — paid tier
- [ ] User can export sheet music PDF — paid tier
- [ ] User can save/load project files — all tiers
- [ ] App works on web, iOS, and Android with shared codebase

### Out of Scope

- Real-time collaboration — important for future, but adds significant complexity (v2+)
- AI semantic editing ("reharmonize in Dorian mode") — powerful feature, defer to paid v2+
- Templates for film scores / game music loops — v2+ paid feature
- OAuth / social login — email/password sufficient for v1
- Offline mode — requires significant additional architecture
- MIDI keyboard input — v2 (focus on accessible inputs first)
- Drawing curves to generate melody — v2 creative input method

## Context

**Market opportunity:** Existing music composition tools force a choice between "simple but limited" (consumer apps) and "powerful but intimidating" (Finale, Sibelius, MuseScore). None effectively bridge this gap or leverage AI for accessibility.

**Technical foundation:** The music engine is the core — sheet music data model → MIDI conversion → instrumental audio rendering. All features are interfaces to this foundation. Getting the data model and engine right enables all future features.

**Target users:**
- Everyday people: No musical training, want to create and share music for fun
- Hobbyists: Some musical knowledge, want an accessible tool for experimentation
- Professionals: Need powerful features, will upgrade for advanced capabilities

**Business model:** Freemium with clear upgrade path. Free tier provides real value (create, play, export audio) while limits encourage upgrade (more sheets, instruments, export formats).

## Constraints

- **Platform:** Cross-platform (web, iOS, Android) from v1 — implies shared codebase approach (React Native, Flutter, or similar)
- **Audio:** Must support high-quality instrumental sound rendering across all platforms
- **Real-time:** Playback must be responsive enough for iterative composition workflow

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| All three platforms for v1 | Maximize reach from launch, cross-platform approach keeps codebase manageable | — Pending |
| Required accounts | Enables freemium limit tracking across devices, future collaboration | — Pending |
| Audio export free, MIDI/PDF paid | Everyday users get shareable output, professionals pay for workflow features | — Pending |
| Humming + tapping for v1 creative inputs | Most accessible methods that don't require musical knowledge or equipment | — Pending |
| Lightweight on-device audio, HQ server rendering | Start with simple piano on-device for instant feedback; server renders high-quality export. Keeps app small, enables premium samples without bloat. Evaluate adding more on-device sounds based on UX during development. | — Pending |

---
*Last updated: 2025-01-25 after adding audio architecture decision*
