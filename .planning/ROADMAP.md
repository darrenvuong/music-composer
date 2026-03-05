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
- [x] **Phase 7.3: Code Quality Foundation** - API error handling, pitch consolidation, logging standardization (INSERTED)
- [x] **Phase 7.4: Bug Fixes & Stability** - Race conditions, memory leaks, async cleanup (INSERTED)
- [x] **Phase 7.5: Business Logic Extraction** - Extract music theory from components, create clean interfaces (INSERTED)
- [x] **Phase 8: Instruments & Sound Library** - New frontend instruments, HQ backend instruments, soundbites
- [x] **Phase 8.1: Expanded Instrument Library** - Harp, saxophones, guitar, bass, recorder, harpsichord, celesta, organ (INSERTED)
- [x] **Phase 9: Quality Improvements** - Sound quality, latency, transcription accuracy, creative input polish
- [ ] **Phase 10: Core Features Expansion** - Drum beats, piano roll, stem export, song sections, copy/paste
- [ ] **Phase 10.1: Audio Timeline & Sample Layering** - Non-notation audio tracks, sound effect placement, sample/loop layering (INSERTED)
- [x] **Phase 11: CDN & Asset Hosting Completion** - Migrate all frontend audio assets + backend Salamander to self-hosted R2
- [x] **Phase 12: Backend Multi-Instrument Rendering** - High-quality SFZ rendering for all instruments, R2-hosted backend sample libraries
- [x] **Phase 13: Testing & Benchmarks** - MIDI/DAW/notation accuracy benchmarks and quality assurance
- [ ] **Phase 14: Web Usability & Launch Readiness** - Polish web app UX for public launch
- [ ] **Phase 15: AI Features** - AI-powered composition assistance (scope TBD)
- [ ] **Phase 16: iOS App** - Build and deploy iOS app to App Store
- [ ] **Phase 17: Android App** - Build and deploy Android app to Play Store
- [ ] **Phase 18: Freemium & Tier Management** - Usage limits, upgrade flows, and tier enforcement
- [ ] **Phase 19: Authentication & Cloud Sync** - User accounts and cross-device synchronization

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

### Phase 7.3: Code Quality Foundation (INSERTED)
**Goal**: Establish code quality patterns that enable confident iteration on core features
**Depends on**: Phase 7.2
**Why Inserted**: Before adding UX features, need solid error handling, logging, and code consolidation to support rapid iteration
**Success Criteria** (what must be TRUE):
  1. API client has proper error handling (no silent failures, errors surfaced to UI)
  2. Pitch utilities consolidated in music-engine (no duplication across packages)
  3. Error logging follows consistent pattern across all packages
**Plans**: 3 plans

Plans:
- [x] 07.3-01-PLAN.md — API client error handling with user-friendly messages
- [x] 07.3-02-PLAN.md — Consolidate pitch utilities into music-engine package
- [x] 07.3-03-PLAN.md — Standardize error logging across packages

### Phase 7.4: Bug Fixes & Stability (INSERTED)
**Goal**: Fix critical bugs and race conditions to ensure stable foundation before UX work
**Depends on**: Phase 7.3
**Why Inserted**: Analysis revealed 29 UX bugs (14 high severity) that could cause crashes, memory leaks, or poor UX
**Success Criteria** (what must be TRUE):
  1. No race conditions in play/pause/stop - operations are properly serialized
  2. All async operations have abort signals - no setState on unmounted components
  3. Memory leaks fixed - keyboard listeners cleaned up, URL objects revoked
  4. Loading states have timeouts - no infinite "loading" screens
  5. Rapid button clicks are debounced or disabled during operations
  6. Error boundaries catch and display component crashes gracefully
**Plans**: 9 plans

**Reference**: See .planning/phases/07.4-bug-fixes-stability/BUGS.md for detailed bug analysis

Plans:
- [x] 07.4-01-PLAN.md — Fix race conditions and async cleanup in useAudio hook
- [x] 07.4-02-PLAN.md — Fix URL leaks and unmount cleanup in useExport hook
- [x] 07.4-03-PLAN.md — Fix animation frame buildup and add mic retry in usePitchDetection
- [x] 07.4-04-PLAN.md — Fix instrument loading race condition in usePlaybackState and TrackPanel
- [x] 07.4-05-PLAN.md — Fix keyboard listeners and playback buttons in NotationEditor
- [x] 07.4-06-PLAN.md — Fix keyboard handling and cleanup in PianoKeyboard
- [x] 07.4-07-PLAN.md — Fix outside click leak and double export in ExportDropdown
- [x] 07.4-08-PLAN.md — Add error boundaries with react-error-boundary

### Phase 7.5: Business Logic Extraction (INSERTED)
**Goal**: Extract music theory logic from components to enable swappable UX layer
**Depends on**: Phase 7.4
**Why Inserted**: Analysis showed tight coupling - 45+ lines of beat calculation in NotationEditor, pitch math duplicated in components
**Success Criteria** (what must be TRUE):
  1. Beat position calculation moved to music-engine (getElementBeatPosition utility)
  2. Duration quantization moved to music-engine (msToDuration, durationToMs utilities)
  3. HummingReview uses pitchUtils from music-engine (no local pitch math)
  4. NotationEditor business logic reduced - component is thin orchestrator
  5. Store facade created to reduce prop drilling (30+ selectors → single interface)
**Plans**: 6 plans

**Reference**: See .planning/phases/07.5-business-logic-extraction/COUPLING-ANALYSIS.md for detailed analysis

Plans:
- [x] 07.5-01-PLAN.md — Extract getElementBeatPosition utility (TDD)
- [x] 07.5-02-PLAN.md — Create msToDuration and durationToMs utilities (TDD)
- [x] 07.5-03-PLAN.md — Replace HummingReview pitch math with music-engine imports
- [x] 07.5-04-PLAN.md — Update NotationEditor to use getElementBeatPosition
- [x] 07.5-05-PLAN.md — Create useNotationEditor facade hook (TDD)
- [x] 07.5-06-PLAN.md — Update HummingReview to use msToDuration utility

### Phase 8: Instruments & Sound Library
**Goal**: Expand frontend instrument selection and add sound effects browser
**Depends on**: Phase 7.5
**Success Criteria** (what must be TRUE):
  1. Frontend instrument library expanded with 14 additional orchestral instruments (woodwinds, brass, pitched percussion)
  2. Dual soundfont library support: VCSL (high quality, CC0) default + GM variants for A/B comparison
  3. Sound effects library available with 11 effects (cinematic, nature, urban categories)
  4. Unified instrument browser UI with tabs for instruments and sound effects
  5. Library toggle (VCSL/GM) enables quality comparison testing
  6. Preview functionality allows hearing sounds before selection
  7. All new instruments integrate with existing multi-track playback
**Deferred** (per CONTEXT.md):
  - Backend HQ rendering instruments (separate concern)
  - Custom sound upload (future phase)
  - Mobile platform instrument loading (web-specific for now)
**Plans**: 9 plans

Plans:
- [x] 08-01-PLAN.md — Expand instrument registry (14 new instruments) and SOUNDFONT_MAP
- [x] 08-02-PLAN.md — Install Howler.js and create SoundEffectLoader
- [x] 08-03-PLAN.md — Create sound effect metadata registry (11 effects, 3 categories)
- [x] 08-04-PLAN.md — Add instrument preview functionality to InstrumentPicker
- [x] 08-05-PLAN.md — Create useInstrumentLoading hook for loading state tracking
- [x] 08-06-PLAN.md — Build unified InstrumentBrowser with tabs (Instruments | Sound Effects)
- [x] 08-07-PLAN.md — Create SoundEffectPicker with categories and preview
- [x] 08-08-PLAN.md — Integration and human verification

### Phase 8.1: Expanded Instrument Library (INSERTED)
**Goal**: Add commonly notated instruments using available VCSL and GM soundfonts
**Depends on**: Phase 8 (needs instrument registry, loader, and browser infrastructure)
**Why Inserted**: Phase 8 built the infrastructure with 21 instruments. VCSL and GM libraries have many more high-quality instruments that are standard in sheet music notation.
**Success Criteria** (what must be TRUE):
  1. Harp added (VCSL Concert Harp) — grand staff, orchestral standard
  2. Alto Saxophone added (GM) — treble clef, concert band/jazz
  3. Tenor Saxophone added (VCSL) — treble clef, jazz standard
  4. Acoustic Guitar added (GM nylon + steel) — treble clef
  5. Electric/Acoustic Bass added (GM) — bass clef
  6. Recorder added (VCSL Baroque Alto) — treble clef, educational
  7. Harpsichord added (VCSL) — grand staff, baroque
  8. Celesta added (GM) — grand staff, orchestral
  9. Pipe Organ added (VCSL) — grand staff
  10. All new instruments have correct clef, range, and transposition metadata
  11. All new instruments appear in InstrumentBrowser with correct library labels
  12. Preview works for all new instruments
  13. Multi-track playback works with new instruments
**Plans**: 3 plans

Plans:
- [x] 08.1-01-PLAN.md — Add 5 VCSL instruments (harp, tenor-saxophone, recorder, harpsichord, pipe-organ) to registry and loader
- [x] 08.1-02-PLAN.md — Add 6 GM instruments (alto-saxophone, guitars, bass, celesta) to registry and loader
- [x] 08.1-03-PLAN.md — Human verification of all 11 new instruments

### Phase 9: Quality Improvements
**Goal**: Polish existing features for professional-grade quality and reliability
**Depends on**: Phase 8
**Success Criteria** (what must be TRUE):
  1. Audio playback latency reduced to <20ms for real-time input feedback
  2. Major bugs and broken features identified and fixed (systematic QA pass)
  3. MIDI transcription handles complex multi-instrument files accurately
  4. Creative inputs (humming, tapping) have improved accuracy and responsiveness
  5. Audio exports produce studio-quality output (proper normalization, no artifacts)
  6. Download/export flows are reliable with proper progress indication
  7. Complex MIDI files with multiple instruments tested and working
**Plans**: 9 plans

**Known Issues to Address:**
- Humming pitch detection accuracy - detected pitches don't match input well (discovered 2026-02-03 UAT)
- PDF export font lookup errors
- MP3 export CORS/backend connectivity

Plans:
- [ ] 09-01-PLAN.md — Fix humming pitch detection (TDD: clarity threshold, FFT size, buffer tuning)
- [ ] 09-02-PLAN.md — Fix PDF export font errors (Helvetica registration before svg2pdf)
- [ ] 09-03-PLAN.md — Fix MP3 export CORS configuration
- [ ] 09-03B-PLAN.md — Add export health check and API client error handling
- [ ] 09-04-PLAN.md — Add velocity curves for musical dynamics (frontend + backend)
- [ ] 09-05-PLAN.md — Add backend reverb for exported audio
- [ ] 09-06-PLAN.md — Systematic QA pass (BUGS.md, QA-CHECKLIST.md)
- [ ] 09-07-PLAN.md — Complex MIDI transcription testing
- [ ] 09-08-PLAN.md — Human verification of all quality improvements

### Phase 10: Core Features Expansion
**Goal**: Add professional music production features for serious composers
**Depends on**: Phase 9
**Success Criteria** (what must be TRUE - updated from CONTEXT.md):
  1. Drum beat editor with step sequencer and kit selector (acoustic + electronic kits)
  2. Piano roll view for precise MIDI-style note editing with velocity lanes
  3. Stem export - separate audio file per track (WAV or MP3 user choice)
  4. Song sections with arrangement view (drag blocks on timeline, reusable sections)
  5. Copy/paste patterns across tracks and compositions
**Deferred** (per CONTEXT.md decisions):
  - Native DAW format support (Ableton/Logic/FL) — too complex, MIDI + stems covers the use case
  - Real-time collaboration — defer to separate phase
  - Volume automation — defer until core features solid
**Plans**: 10 plans in 5 waves

Plans:
- [ ] 10-01-PLAN.md — Extend Track type with viewMode, add Section/Arrangement types
- [ ] 10-02-PLAN.md — Add DrumKit and DrumPattern types with preset kits and pattern utilities
- [ ] 10-03-PLAN.md — Create DrumSequencer UI with step grid, kit selection, and playback
- [ ] 10-04-PLAN.md — Create PianoRoll UI with note placement, resize, and velocity lane
- [ ] 10-05-PLAN.md — Add section/arrangement store actions and utilities
- [ ] 10-06-PLAN.md — Wire view toggle between notation, piano roll, and drum grid
- [ ] 10-07-PLAN.md — Create ArrangementView with draggable section blocks
- [ ] 10-08-PLAN.md — Implement stem export with OfflineAudioContext
- [ ] 10-09-PLAN.md — Implement copy/paste functionality with keyboard shortcuts
- [ ] 10-10-PLAN.md — Human verification of all Phase 10 features

### Phase 10.1: Audio Timeline & Sample Layering (INSERTED)
**Goal**: Add non-notation audio track type for layering sound effects, samples, and loops alongside traditional notation tracks — bridging notation and DAW workflows
**Depends on**: Phase 10 (needs piano roll, drum editor, and track layering foundation)
**Why Inserted**: Sound effects browser (Phase 8) provides browse/preview but no way to place effects in compositions. App's core value is music creation, not just notation — needs DAW-like capabilities for non-pitched content.
**Success Criteria** (what must be TRUE):
  1. Audio timeline track type exists alongside notation tracks (time-based, not measure-based)
  2. Sound effects from Phase 8 browser can be placed on audio timeline at specific points
  3. Audio clips/samples can be imported and placed on timeline
  4. Audio timeline tracks play back in sync with notation tracks
  5. Drum patterns from Phase 10 can be represented on audio timeline as alternative to notation
  6. Volume/pan automation on audio timeline tracks
  7. Mixed export works — notation + audio timeline rendered together for audio export
  8. MIDI export handles GM sound effect instruments (programs 120-127) for compatible effects
**Plans**: TBD (run /gsd:plan-phase 10.1)

Plans:
- [ ] 10.1-01: TBD during phase planning

### Phase 11: CDN & Asset Hosting Completion
**Goal**: Migrate all audio assets to self-hosted Cloudflare R2, eliminating all third-party CDN dependencies for both frontend and backend
**Depends on**: Phase 10
**Requirements**: PLAT-01
**Success Criteria** (what must be TRUE):
  1. VCSL (Versilian) frontend instruments load from R2 instead of smpldsnds.github.io
  2. DrumMachine frontend samples load from R2 instead of hardcoded smplr CDN
  3. Backend Salamander piano SFZ+FLAC available from R2 via manifest-based download
  4. Custom domain (e.g., assets.yourapp.com) configured on R2 bucket
  5. Zero dependency on third-party GitHub Pages CDNs for any audio asset

**Context**: Phase partially completed — GM Soundfont instruments (128) and SplendidGrandPiano (225 samples) already migrated to R2 (pub-8bac0334439c493dae12f9e622bc36fe.r2.dev). Remaining frontend work requires `pnpm patch smplr` to override hardcoded URLs for VCSL and DrumMachine. Backend Salamander currently downloaded from freepats.zenvoid.org.

**Plans**: 4 plans

Plans:
- [x] 11-01-PLAN.md — Mirror VCSL and DrumMachine samples from GitHub Pages to R2, add R2 URL constants
- [x] 11-02-PLAN.md — Patch smplr to redirect VCSL and DrumMachine URLs from GitHub Pages to R2
- [x] 11-03-PLAN.md — Upload Salamander to R2, create instrument manifest, build manifest-based download script
- [x] 11-04-PLAN.md — Configure custom domain on R2 bucket (SKIPPED — deferred to Phase 14)

### Phase 12: Backend Multi-Instrument Rendering
**Goal**: Backend renders each track with its correct instrument at high quality, matching all 128 frontend instruments
**Depends on**: Phase 11
**Requirements**: PLAT-01
**Success Criteria** (what must be TRUE):
  1. Backend export renders each track with the correct instrument (not piano-for-everything)
  2. All 128 GM instruments render via sfizz + dedicated SFZ libraries (no FluidSynth)
  3. All SFZ files hosted on R2 under `backend-instruments/` and downloaded via manifest system
  4. Per-instrument gain normalization applied before stem mixing
  5. Adding a new backend instrument requires only: upload to R2, add manifest entry, add SFZ path mapping

**Context**: Backend currently uses sfizz + Salamander Piano for ALL tracks — violin, flute, etc. all render as piano. Frontend offers 128 GM instruments. Backend needs SFZ sources for all 128. Sources documented in `apps/backend/INSTRUMENT-SOURCES.md`: Salamander (piano), VPO (orchestral), VCSL (percussion/keyboards), FreePats (guitars, synths, etc.), Karoryfer (bass, saxes), Discord SFZ GM Bank (baseline for remaining ~60). Estimated total: ~4.3 GB.

**Approach**:
- All instruments render via sfizz — no FluidSynth dependency
- Tiered SFZ sources: Salamander > VPO > VCSL > FreePats/Karoryfer > Discord GM Bank
- Multi-track MIDI generation, per-track sfizz rendering with `--track N` flag
- Per-instrument gain normalization, ffmpeg stem mixing, reverb + peak normalization
- Manual step required: source, package, and upload SFZ libraries to R2 before end-to-end testing

**Plans**: 5 plans

Plans:
- [x] 12-01-PLAN.md — Multi-track MIDI generation (compositionToMultiTrackMidi with per-track GM programs)
- [x] 12-02-PLAN.md — Backend instrument mapping (all 128 GM → SFZ paths) + manifest entries + download script
- [x] 12-03-PLAN.md — Multi-instrument export pipeline (sfizz per-track rendering, gain, stem mixing)
- [x] 12-04-PLAN.md — Tests for instrument mapping and stem mixer, full build validation
- [x] 12-05-PLAN.md — Gap closure: upload missing R2 libraries, populate instruments.json sha256/sizeBytes

### Phase 13: Testing & Benchmarks
**Goal**: Establish quality benchmarks and comprehensive testing for accuracy verification
**Depends on**: Phase 12
**Success Criteria** (what must be TRUE):
  1. MIDI accuracy benchmark suite - measures transcription fidelity against reference files
  2. DAW compatibility tests - verified import/export with major DAW software
  3. Musical notation accuracy tests - validates rendering against engraving standards
  4. Performance benchmarks - playback latency, render time, memory usage
  5. Regression test suite prevents quality degradation
  6. Automated CI pipeline runs all benchmarks on each release
  7. Public accuracy scores published for transparency
  8. Benchmark MIDI suite (10-20 files) stress-testing dynamics, pedal, polyphony, tempo changes
  9. Audio metrics pipeline computes objective quality metrics (clipping, RMS, spectral analysis) from rendered audio
**Plans**: 7 plans

Plans:
- [x] 13-01-PLAN.md — MIDI accuracy metrics module (precision/recall/F-measure) + accuracy test suite
- [x] 13-02-PLAN.md — DAW compatibility tests (SMF validation) + round-trip fidelity measurements
- [x] 13-03-PLAN.md — Performance benchmarks with vitest bench (transcription, export, pitch utilities)
- [x] 13-04-PLAN.md — Notation accuracy screenshot tests (Playwright) + accuracy report aggregator
- [x] 13-05-PLAN.md — CI pipeline enhancement (benchmarks workflow) + public accuracy scores in README
- [x] 13-06-PLAN.md — Benchmark MIDI suite: stress-test files for dynamics, pedal, polyphony, tempo
- [x] 13-07-PLAN.md — Audio quality metrics pipeline (spectrogram generation, clipping/RMS/spectral analysis)

### Phase 14: Web Usability & Launch Readiness
**Goal**: Polish web app UX to a launchable state for public users
**Depends on**: Phase 13
**Requirements**: PLAT-01
**Success Criteria** (what must be TRUE):
  1. Web app has intuitive onboarding flow for first-time users
  2. UI is responsive and works well on desktop and tablet browsers
  3. Error states are handled gracefully with user-friendly messages
  4. Loading states and feedback are clear during async operations
  5. Core user flows (create, edit, play, export) are smooth and discoverable
  6. Web app deployed and accessible at production URL
  7. Systematic `data-testid` schema on notes, measures, selections, panels, and playback controls
  8. Playwright UX audit: golden user journeys (5 critical paths), accessibility (axe-core), responsive screenshots, interaction timing, first-run experience
  9. UX audit generates a reviewable report (screenshots + metrics) identifying improvement opportunities

**Research**: 08-RESEARCH.md (competitor UX analysis, standard stack, architecture patterns)
**Plans**: 6 plans

Plans:
- [ ] 14-01-PLAN.md — Install sonner toast system, replace alert() calls, add loading spinners
- [ ] 14-02-PLAN.md — Reorganize header into groups, add responsive CSS for tablet breakpoints
- [ ] 14-03-PLAN.md — Add systematic data-testid attributes to all interactive elements
- [ ] 14-04-PLAN.md — Add React Joyride onboarding tour for first-time users
- [ ] 14-05-PLAN.md — Create Playwright UX audit suite (journeys, accessibility, responsive)
- [ ] 14-06-PLAN.md — Deploy to Vercel, create UX audit report generator, human verification

### Phase 15: AI Features
**Goal**: Leverage AI to assist composers with intelligent suggestions and automation
**Depends on**: Phase 14
**Success Criteria** (what must be TRUE):
  1. TBD - scope to be brainstormed

**Potential Features (to be refined):**
  - AI chord progression suggestions based on melody
  - Auto-harmonization of single-voice melodies
  - Style transfer (transform piece to different genre)
  - Intelligent accompaniment generation
  - AI-powered arrangement suggestions
  - Voice leading assistance
  - Melody completion/continuation
  - AI-in-the-loop audio QA: Claude evaluates spectrograms + metrics from Phase 13 pipeline against structured rubric (pass/fail, regression detection, A/B instrument comparison, root cause analysis)
  - Lyrics-to-melody generation
**Plans**: TBD (run /gsd:plan-phase 15)

Plans:
- [ ] 15-01: TBD during phase planning

### Phase 16: iOS App
**Goal**: Build and deploy iOS app to App Store
**Depends on**: Phase 15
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
- [ ] 16-01: TBD during phase planning

### Phase 17: Android App
**Goal**: Build and deploy Android app to Play Store
**Depends on**: Phase 16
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
- [ ] 17-01: TBD during phase planning

### Phase 18: Freemium & Tier Management
**Goal**: Business model enforced with clear free tier value and upgrade incentives
**Depends on**: Phase 17
**Requirements**: ACCT-04, ACCT-05, INST-03, INST-04
**Success Criteria** (what must be TRUE):
  1. Free tier user can create up to 3 compositions and is blocked from creating fourth
  2. Free tier user can use piano and one other instrument, with remaining instruments locked
  3. Free tier user sees note limit per sheet enforced and receives upgrade prompt when approaching limit
  4. User can view pricing and upgrade to paid tier via payment flow
  5. Paid tier user has unlimited compositions, instruments, and notes verified working
**Plans**: TBD

Plans:
- [ ] 18-01: TBD during phase planning

### Phase 19: Authentication & Cloud Sync
**Goal**: User accounts and cross-device synchronization for compositions
**Depends on**: Phase 18
**Requirements**: ACCT-01, ACCT-02, ACCT-03
**Success Criteria** (what must be TRUE):
  1. User can create an account with email/password or OAuth (Google, Apple)
  2. User can sign in and see their compositions synced across devices
  3. Compositions are stored securely in the cloud with user ownership
  4. User can sign out and data is cleared from local device
  5. Offline mode allows editing with automatic sync when online
**Plans**: TBD

Plans:
- [ ] 19-01: TBD during phase planning

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 3.1 -> 3.2 -> 4 -> 5 -> 6 -> 7 -> 7.1 -> 7.2 -> 7.3 -> 7.4 -> 7.5 -> 8 -> 8.1 -> 9 -> 10 -> 10.1 -> 11 -> 12 -> 13 -> 14 -> 15 -> 16 -> 17 -> 18 -> 19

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
| 7.3 Code Quality Foundation | 3/3 | Complete | 2026-02-02 |
| 7.4 Bug Fixes & Stability | 8/8 | Complete | 2026-02-03 |
| 7.5 Business Logic Extraction | 6/6 | Complete | 2026-02-03 |
| 8. Instruments & Sound Library | 8/8 | Complete | 2026-02-04 |
| 8.1 Expanded Instrument Library | 3/3 | Complete | 2026-02-05 |
| 9. Quality Improvements | 0/9 | Not started | - |
| 10. Core Features Expansion | 0/10 | Planned | - |
| 10.1 Audio Timeline & Sample Layering | 0/TBD | Not started | - |
| 11. CDN & Asset Hosting Completion | 4/4 | Complete | 2026-02-20 |
| 12. Backend Multi-Instrument Rendering | 5/5 | Complete | 2026-02-25 |
| 13. Testing & Benchmarks | 7/7 | Complete | 2026-03-01 |
| 14. Web Usability & Launch Readiness | 0/6 | Planned | - |
| 15. AI Features | 0/TBD | Not started | - |
| 16. iOS App | 0/TBD | Not started | - |
| 17. Android App | 0/TBD | Not started | - |
| 18. Freemium & Tier Management | 0/TBD | Not started | - |
| 19. Authentication & Cloud Sync | 0/TBD | Not started | - |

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
