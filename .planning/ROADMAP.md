# Roadmap: Music Composer App

## Overview

This roadmap delivers a cross-platform music composition app that transforms any input (notation, humming, tapping) into playable sheet music with realistic instrumental sounds. The journey progresses from foundational architecture through core notation and playback features, enabling creative input methods, and culminating in a freemium product deployed across web, iOS, and Android platforms.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Project Foundation & Setup** - Cross-platform monorepo, tooling, and scaffolding
- [x] **Phase 2: Music Data Model & State** - Core data structures and state management
- [x] **Phase 3: Basic Notation Editing** - Note input, durations, time/key signatures
- [x] **Phase 3.1: Music Model Richness** - Enhance types for tempo, pedals, ties, tuplets, grace notes (INSERTED)
- [x] **Phase 3.2: Transcription Pipeline** - Improve MIDI transcription accuracy and coverage (INSERTED)
- [x] **Phase 4: Notation Expression** - Articulations, dynamics, and undo/redo
- [x] **Phase 5: Audio Playback Engine** - MIDI generation, playback controls, and instrument rendering
- [x] **Phase 6: Export Capabilities** - Backend HQ audio rendering, MP3/WAV download, MIDI/PDF export
- [x] **Phase 7: Creative Input Methods** - Virtual keyboard, humming transcription, rhythm tapping
- [x] **Phase 7.1: Multi-Track Foundation** - Multiple tracks, instruments, clefs (INSERTED)
- [x] **Phase 7.2: Frontend Refactoring** - Modular renderer, extracted hooks, comprehensive tests (INSERTED)
- [ ] **Phase 8: Web Usability & Launch Readiness** - Polish web app UX for public launch
- [ ] **Phase 9: iOS App** - Build and deploy iOS app to App Store
- [ ] **Phase 10: Android App** - Build and deploy Android app to Play Store
- [ ] **Phase 11: Freemium & Tier Management** - Usage limits, upgrade flows, and tier enforcement
- [ ] **Phase 12: Authentication & Cloud Sync** - User accounts and cross-device synchronization

## Phase Details

### Phase 1: Project Foundation & Setup
**Goal**: Development environment and cross-platform architecture ready for feature development
**Depends on**: Nothing (first phase)
**Requirements**: PLAT-04
**Success Criteria** (what must be TRUE):
  1. Monorepo builds successfully with shared TypeScript packages for web, iOS, and Android targets
  2. Development server runs with hot reload on all three platforms
  3. Basic navigation structure loads on web browser, iOS simulator, and Android emulator
  4. CI/CD pipeline runs automated builds and basic tests
**Plans**: 1 plan

Plans:
- [x] 01-01-PLAN.md — Initialize monorepo with pnpm, Turborepo, Expo, backend skeleton, 6 shared packages, Docker PostgreSQL, and GitHub Actions CI

### Phase 2: Music Data Model & State
**Goal**: Canonical music representation and state management foundation that all features depend on
**Depends on**: Phase 1
**Requirements**: None directly (foundational infrastructure)
**Success Criteria** (what must be TRUE):
  1. Music data model can represent notes, rests, measures, time signatures, and key signatures in TypeScript
  2. State management handles composition state with immutable updates and undo/redo history
  3. Data model can be serialized to JSON and persisted to local storage
  4. Unit tests validate data model operations and state transitions
**Plans**: 4 plans

Plans:
- [x] 02-01-PLAN.md — Core TypeScript types for music representation (Note, Rest, Chord, Measure, Composition hierarchy)
- [x] 02-02-PLAN.md — Music engine logic (duration arithmetic with Fraction.js, measure validation, factory functions)
- [x] 02-03-PLAN.md — Zustand state store with zundo undo/redo and cross-platform persistence
- [x] 02-04-PLAN.md — Unit tests for duration, validation, store, and factories

### Phase 3: Basic Notation Editing
**Goal**: Users can create and edit basic sheet music with traditional notation
**Depends on**: Phase 2
**Requirements**: NOT-01, NOT-02, NOT-03, NOT-04
**Success Criteria** (what must be TRUE):
  1. User can tap/click on staff to add notes and rests at different pitches
  2. User can select note durations (whole, half, quarter, eighth, sixteenth) before placing notes
  3. User can set time signature (4/4, 3/4, 6/8) and see correct measure divisions
  4. User can set key signature and see correct accidentals displayed on staff
  5. VexFlow renders notation that updates in real-time as user edits
**Plans**: 9 plans

Plans:
- [x] 03-01-PLAN.md — Install VexFlow, gesture handler, reanimated packages; create music-renderer package with font loading
- [x] 03-02-PLAN.md — Create duration selection toolbar (DurationPicker, Toolbar with note/rest toggle and dotted button)
- [x] 03-03-PLAN.md — VexFlow conversion utilities (dataToVexFlow, pitchMapping, measureLayout)
- [x] 03-04-PLAN.md — VexFlow rendering components (ScoreView, MeasureView, useVexFlowRenderer hook)
- [x] 03-05-PLAN.md — Cursor system (useCursor hook, Cursor component for visual insertion point)
- [x] 03-06-PLAN.md — Touch-to-note gesture handling (useTouchToNote hook, ScoreView integration)
- [x] 03-07-PLAN.md — Signature pickers (TimeSignaturePicker, KeySignaturePicker modals)
- [x] 03-08-PLAN.md — NotationEditor screen integrating all components with composition store
- [x] 03-09-PLAN.md — Human verification of complete notation editing flow

### Phase 3.1: Music Model Richness (INSERTED)
**Goal**: Incrementally enhance music data types to support fuller expression
**Depends on**: Phase 3
**Why Inserted**: Gap analysis revealed model limitations discovered during MIDI transcription work
**Success Criteria** (what must be TRUE):
  1. Evaluate current models and frontend code for refactor needs before enhancements
  2. Tempo changes extractable from MIDI and renderable on score
  3. Additional pedals (soft/sostenuto) supported in types and playback
  4. Ties between same-pitch notes detected and rendered
  5. Tuplet rhythms (triplets, etc.) supported in types
  6. Grace notes supported in types and rendered
  7. Each increment manually tested before proceeding to next
**Plans**: 6 plans

Plans:
- [x] 03.1-01-PLAN.md — Evaluate current rendering code for refactoring needs before enhancements
- [x] 03.1-02-PLAN.md — Add tempo marking rendering (StaveTempo on first measure)
- [x] 03.1-03-PLAN.md — Add pedal marking rendering (sustain, sostenuto, soft)
- [x] 03.1-04-PLAN.md — Add tie rendering between same-pitch notes
- [x] 03.1-05-PLAN.md — Add tuplet rendering with bracket and ratio number
- [x] 03.1-06-PLAN.md — Add GraceNote type and rendering

### Phase 3.2: Transcription Pipeline (INSERTED)
**Goal**: Improve MIDI transcription accuracy and coverage
**Depends on**: Phase 3.1 (needs model enhancements first)
**Why Inserted**: Transcription gaps discovered during demo song imports
**Success Criteria** (what must be TRUE):
  1. Auto-extract tempo and time signature from MIDI meta events
  2. Auto-detect key signature from pitch distribution
  3. Derive dynamics markings (pp-ff) from velocity ranges
  4. Detect and transcribe ties (same pitch across beat boundaries)
  5. Detect and transcribe tuplets (non-standard rhythmic divisions)
  6. Each improvement manually tested with existing MIDI files
**Plans**: 6 plans

Plans:
- [x] 03.2-01-PLAN.md — Create midi-transcriber package with MIDI parsing and meta extraction
- [x] 03.2-02-PLAN.md — Implement Krumhansl-Schmuckler key detection (TDD)
- [x] 03.2-03-PLAN.md — Implement velocity-to-dynamics mapping with percentile mode
- [x] 03.2-04-PLAN.md — Implement tie detection with gap tolerance
- [x] 03.2-05-PLAN.md — Implement tuplet detection with timing analysis
- [x] 03.2-06-PLAN.md — Create transcription pipeline orchestrator and verify with MIDI files

### Phase 4: Notation Expression
**Goal**: Users can add musical expression and correct editing mistakes
**Depends on**: Phase 3
**Requirements**: NOT-05, NOT-06, NOT-07
**Success Criteria** (what must be TRUE):
  1. User can add articulations (staccato, accent, tenuto, fermata) to notes and see them rendered ✓
  2. User can add dynamics markings (pp, p, mp, mf, f, ff, crescendo, diminuendo) to measures ✓
  3. User can undo editing actions and restore previous composition state ✓
  4. User can redo actions after undoing them ✓
**Plans**: 1 plan (implemented during earlier phases)

**Implementation Notes:**
- Articulations: ArticulationPalette component with staccato, accent, tenuto, marcato, fermata support
- Point dynamics (pp-fff): DynamicsPalette with velocity mapping for playback
- Crescendo/diminuendo: HairpinPalette for creating hairpins + VexFlow StaveHairpin rendering + velocity interpolation
- Undo/redo: Zundo middleware with 100-action history, keyboard shortcuts (Ctrl+Z, Ctrl+Y)

Plans:
- [x] 04-01-PLAN.md — Crescendo/diminuendo UI, rendering, and playback (completed in-session)

### Phase 5: Audio Playback Engine
**Goal**: Users can hear their compositions played back with realistic instrument sounds
**Depends on**: Phase 4
**Requirements**: PLAY-01, PLAY-02, PLAY-03, PLAY-04, INST-01, INST-02
**Success Criteria** (what must be TRUE):
  1. User can press play and hear their composition with piano sound ✓
  2. User can pause playback mid-composition and resume from same position ⚠️ (known bug - resumes from wrong position)
  3. User can stop playback and return to beginning ✓
  4. User can adjust tempo (BPM) and hear playback speed change accordingly ✓
  5. User can enable metronome and hear click track during playback ✓
  6. User sees visual cursor move across notation in sync with audio playback ✓
  7. User can select different instruments for tracks and hear instrument-specific sounds ✓
**Plans**: 1 plan (implemented in-session)

**Implementation Notes:**
- Tempo slider UI (40-208 BPM) with real-time adjustment
- Metronome toggle with accent on beat 1 (oscillator-based clicks)
- Instrument selector: piano (SplendidGrandPiano), electric piano, organ, strings, synth (Soundfont)
- Playback cursor sync via onNoteStart callback
- Known bug: pause/resume starts from incorrect position (to be fixed)

Plans:
- [x] 05-01-PLAN.md — Tempo control, metronome, pause/resume, instrument selection (completed in-session)

### Phase 6: Export Capabilities
**Goal**: Users can download high-quality audio of their compositions and export to other formats
**Depends on**: Phase 5
**Requirements**: EXPRT-01, EXPRT-02, EXPRT-03
**Success Criteria** (what must be TRUE):
  1. User can export composition as high-quality MP3 or WAV audio file (server-rendered)
  2. User can export composition as MIDI file
  3. User can export sheet music as PDF with proper notation formatting
  4. Exported audio files play correctly in standard media players
  5. Exported MIDI files open correctly in DAW software (GarageBand, Logic, Ableton)
  6. MIDI export round-trip tests pass (Composition → MIDI → parse → verify events match)
  7. Dev-mode note count debug UI shows total notes = rendered = played (sync verification)
**Plans**: 6 plans

Plans:
- [x] 06-01-PLAN.md — Create midi-exporter package with TDD (Composition to MIDI conversion)
- [x] 06-02-PLAN.md — Create pdf-exporter package (VexFlow SVG to PDF)
- [x] 06-03-PLAN.md — Create audio-renderer package (sfizz + FFmpeg)
- [x] 06-04-PLAN.md — Create backend export API (POST /api/export/audio)
- [x] 06-05-PLAN.md — Create export UI components (ExportDropdown, AudioPreview)
- [x] 06-06-PLAN.md — Integration and human verification

**Implementation Notes:**
- Docker container with sfizz built from source for SFZ audio rendering
- Salamander Grand Piano SFZ soundfont (707MB, 48kHz, 24-bit, 16 velocity layers)
- Quality presets: standard (128k), high (192k), studio (320k)
- Client-side MIDI/PDF export, server-side WAV/MP3 export
- Scheduler timing improvements for dense MIDI playback (250ms lookahead, 100ms late tolerance)

### Phase 7: Creative Input Methods
**Goal**: Users can create notation through accessible input methods beyond traditional note-by-note editing
**Depends on**: Phase 6
**Requirements**: CREA-01, CREA-02, CREA-03
**Success Criteria** (what must be TRUE):
  1. User can tap on-screen piano keyboard and see notes added to staff at selected duration
  2. User can record humming/singing and see it converted to notation on staff
  3. User can review and correct AI-generated notation from humming before accepting
  4. User can tap rhythms and see rhythm pattern converted to notation
  5. User receives feedback when audio quality is too low for accurate transcription
**Plans**: 6 plans

Plans:
- [x] 07-01-PLAN.md — Create creative-input package with pitch/rhythm/quality utilities
- [x] 07-02-PLAN.md — Virtual piano keyboard for web (audio + note input)
- [x] 07-03-PLAN.md — Humming transcription with pitch detection (web)
- [x] 07-04-PLAN.md — Rhythm tapping input with quantization (web)
- [x] 07-05-PLAN.md — Humming review UI and audio quality feedback
- [x] 07-06-PLAN.md — Integration and human verification

### Phase 7.1: Multi-Track Foundation (INSERTED)
**Goal**: Support multiple tracks with different instruments, enabling professional multi-voice compositions
**Depends on**: Phase 7
**Why Inserted**: Foundation for instrument architecture - enables orchestral/ensemble compositions
**Success Criteria** (what must be TRUE):
  1. User can add multiple tracks to a composition, each with its own instrument assignment
  2. User can select a track and edit notes on that track only
  3. All tracks render vertically in score view with correct clefs
  4. All tracks play back simultaneously with their assigned instruments
  5. Track panel UI allows track selection, mute, solo, and instrument assignment
  6. Instrument registry provides metadata (clef, range, transposition) for each instrument
  7. Frontend lazy-loads instrument soundfonts on-demand
**Plans**: 7 plans

Plans:
- [x] 07.1-01-PLAN.md — Create instrument types, update Track structure, build instrument registry (8 instruments)
- [x] 07.1-02-PLAN.md — Extend compositionStore and editorStore with multi-track operations and track selection
- [x] 07.1-03-PLAN.md — Update ScoreView for multi-track vertical rendering with clef-aware pitch positioning
- [x] 07.1-04-PLAN.md — Create TrackPanel and InstrumentPicker UI components
- [x] 07.1-05-PLAN.md — Implement multi-track playback with lazy soundfont loading
- [x] 07.1-06-PLAN.md — Wire track-aware editing (click to select, add notes to selected track)
- [x] 07.1-07-PLAN.md — Human verification of complete multi-track workflow

**Reference**: See .planning/instrument-architecture.md for detailed design

### Phase 7.2: Frontend Refactoring (INSERTED)
**Goal:** Refactor frontend codebase for modularity to enable alternative views, additional input methods, and easier UX changes
**Depends on:** Phase 7.1
**Why Inserted:** Code review revealed significant duplication and tightly-coupled rendering code that will impede Phase 8+ work
**Success Criteria** (what must be TRUE):
  1. LayoutEngine, ClickDetector, VexFlowRenderer are independent modules with comprehensive tests
  2. ScoreView is a thin orchestrator delegating to extracted modules (done in R3-R5)
  3. Shared hooks (usePlaybackState) replace duplicated state management
  4. PianoKeyboard uses shared midiToPitch utility, not local duplicate (done in R7)
  5. All existing functionality preserved (no visual or behavioral changes)
**Plans**: 4 plans

Plans:
- [x] 07.2-01-PLAN.md — Add VexFlowRenderer and ClickDetector unit tests
- [x] 07.2-02-PLAN.md — Add usePlaybackState hook tests
- [x] 07.2-03-PLAN.md — Migrate vexflowRenderer.ts to rendering module, delete legacy files
- [x] 07.2-04-PLAN.md — Integrate usePlaybackState into NotationEditor

**Details:**
Work partially completed outside GSD:
- R1-R8 refactoring phases executed (see .planning/refactoring-execution.md)
- ScoreView reduced from ~810 to 520 lines
- VexFlowRenderer, LayoutEngine, ClickDetector extracted
- Remaining: comprehensive tests, NotationEditor integration, legacy file cleanup

### Phase 8: Web Usability & Launch Readiness
**Goal**: Polish web app UX to a launchable state for public users
**Depends on**: Phase 7.2
**Requirements**: PLAT-01
**Success Criteria** (what must be TRUE):

  *Technical Foundation (Prerequisites):*
  1. API client has proper error handling (no silent failures, errors surfaced to UI)
  2. Pitch utilities consolidated in music-engine (no duplication across packages)
  3. Error logging follows consistent pattern across all packages

  *User Experience:*
  4. Web app has intuitive onboarding flow for first-time users
  5. UI is responsive and works well on desktop and tablet browsers
  6. Error states are handled gracefully with user-friendly messages
  7. Loading states and feedback are clear during async operations
  8. Core user flows (create, edit, play, export) are smooth and discoverable
  9. Web app deployed and accessible at production URL

**Research**: 08-RESEARCH.md (competitor UX analysis, standard stack, architecture patterns)
**Plans**: 8 plans

Plans:
- [ ] 08-01-PLAN.md — API client error handling with user-friendly messages
- [ ] 08-02-PLAN.md — Consolidate pitch utilities into music-engine package
- [ ] 08-03-PLAN.md — Standardize error logging across packages
- [ ] 08-04-PLAN.md — Install react-error-boundary, sonner, react-joyride + setup providers
- [ ] 08-05-PLAN.md — Responsive CSS breakpoints (768px tablet, 1200px desktop)
- [ ] 08-06-PLAN.md — Onboarding tour with react-joyride (3-5 steps)
- [ ] 08-07-PLAN.md — Toast notifications for export and loading states
- [ ] 08-08-PLAN.md — Vercel deployment configuration and production deploy

### Phase 9: iOS App
**Goal**: Build and deploy iOS app to App Store
**Depends on**: Phase 8
**Requirements**: PLAT-02
**Success Criteria** (what must be TRUE):
  1. iOS app builds and runs on iPhone and iPad devices without crashes
  2. All core features (notation, playback, creative input, export) work on iOS
  3. Native iOS UI patterns followed (navigation, gestures, keyboard handling)
  4. Audio playback works correctly with iOS audio session management
  5. App submitted and approved on App Store
  6. Performance meets latency targets (<50ms audio latency, <100ms UI response)
**Plans**: TBD

Plans:
- [ ] 09-01: TBD during phase planning

### Phase 10: Android App
**Goal**: Build and deploy Android app to Play Store
**Depends on**: Phase 9
**Requirements**: PLAT-03
**Success Criteria** (what must be TRUE):
  1. Android app builds and runs on Android phones and tablets without crashes
  2. All core features (notation, playback, creative input, export) work on Android
  3. Native Android UI patterns followed (material design, back button, permissions)
  4. Audio playback works correctly with Android audio focus management
  5. App submitted and approved on Play Store
  6. Performance meets latency targets (<50ms audio latency, <100ms UI response)
**Plans**: TBD

Plans:
- [ ] 10-01: TBD during phase planning

### Phase 11: Freemium & Tier Management
**Goal**: Business model enforced with clear free tier value and upgrade incentives
**Depends on**: Phase 10
**Requirements**: ACCT-04, ACCT-05, INST-03, INST-04
**Success Criteria** (what must be TRUE):
  1. Free tier user can create up to 3 compositions and is blocked from creating fourth
  2. Free tier user can use piano and one other instrument, with remaining instruments locked
  3. Free tier user sees note limit per sheet enforced and receives upgrade prompt when approaching limit
  4. User can view pricing and upgrade to paid tier via payment flow
  5. Paid tier user has unlimited compositions, instruments, and notes verified working
**Plans**: TBD

Plans:
- [ ] 11-01: TBD during phase planning

### Phase 12: Authentication & Cloud Sync
**Goal**: User accounts and cross-device synchronization for compositions
**Depends on**: Phase 11
**Requirements**: ACCT-01, ACCT-02, ACCT-03
**Success Criteria** (what must be TRUE):
  1. User can create an account with email/password or OAuth (Google, Apple)
  2. User can sign in and see their compositions synced across devices
  3. Compositions are stored securely in the cloud with user ownership
  4. User can sign out and data is cleared from local device
  5. Offline mode allows editing with automatic sync when online
**Plans**: TBD

Plans:
- [ ] 12-01: TBD during phase planning

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 3.1 -> 3.2 -> 4 -> 5 -> 6 -> 7 -> 7.1 -> 7.2 -> 8 -> 9 -> 10 -> 11 -> 12

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Project Foundation & Setup | 1/1 | Complete | 2026-01-26 |
| 2. Music Data Model & State | 4/4 | Complete | 2026-01-27 |
| 3. Basic Notation Editing | 9/9 | Complete | 2026-01-28 |
| 3.1 Music Model Richness | 6/6 | Complete | 2026-01-29 |
| 3.2 Transcription Pipeline | 6/6 | Complete | 2026-01-29 |
| 4. Notation Expression | 1/1 | Complete | 2026-01-30 |
| 5. Audio Playback Engine | 1/1 | Complete | 2026-01-31 |
| 6. Export Capabilities | 6/6 | Complete | 2026-01-31 |
| 7. Creative Input Methods | 6/6 | Complete | 2026-01-31 |
| 7.1 Multi-Track Foundation | 7/7 | Complete | 2026-02-02 |
| 7.2 Frontend Refactoring | 4/4 | Complete | 2026-02-02 |
| 8. Web Usability & Launch Readiness | 0/8 | Not started | - |
| 9. iOS App | 0/TBD | Not started | - |
| 10. Android App | 0/TBD | Not started | - |
| 11. Freemium & Tier Management | 0/TBD | Not started | - |
| 12. Authentication & Cloud Sync | 0/TBD | Not started | - |

## Future Work (Backlog)

Items identified for future phases, not yet scheduled:

### Multi-Track MIDI Support
**Priority**: Low (nice-to-have)
**Discovered**: Phase 3.2 transcription work
**Description**: Currently, MIDI files with multiple tracks are merged into a single piano track during transcription. Full multi-track support would require:
1. **Data Model**: Already supports multiple tracks, but toComposition() merges to single track
2. **Transcription**: Preserve track separation, detect instrument per track
3. **Visual Notation**: Render multiple staves (grand staff, orchestral score)
4. **Audio Playback**: Play multiple tracks with different instruments simultaneously
5. **UI**: Track management (add/remove/rename tracks, per-track instrument selection)

**Effort**: Large - touches all layers of the stack
**Suggested Phase**: After Phase 10 (post-MVP enhancement)

### Self-Host Piano Samples or Use Reliable CDN
**Priority**: Medium (reliability improvement)
**Discovered**: Bug fix session - GitHub Pages CDN outage
**Description**: The `smplr` library loads piano samples from `danigb.github.io` (GitHub Pages), which can be slow or unreliable. Options:
1. **Self-host samples**: Download ~50MB of SplendidGrandPiano samples, serve from own CDN or `/public` folder
2. **Use alternative CDN**: Mirror samples to jsDelivr, Cloudflare R2, or AWS S3
3. **Add fallback**: Implement retry logic with fallback to simpler Soundfont or Web Audio oscillator synthesis

**Current workaround**: None - relies on external GitHub Pages availability
**Effort**: Small-Medium
**Suggested Phase**: Phase 5 (Audio Playback Engine) or later
