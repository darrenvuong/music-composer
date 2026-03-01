# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2025-01-25)

**Core value:** Anyone can create music they can hear and share — the app transforms any input (notation, humming, tapping) into playable sheet music with real instrumental sounds.
**Current focus:** Phase 13 - Testing & Benchmarks

## Current Position

Phase: 13 of 22 (Testing & Benchmarks)
Plan: 7 of 7 (Phase 13 complete)
Status: Phase Complete
Last activity: 2026-03-01 - Completed 13-05 (CI Pipeline Enhancement + README Accuracy Scores)

Progress: [██████████████████████░] Phase 13/22 in progress

## Performance Metrics

**Velocity:**
- Total plans completed: 92
- Average duration: 3.4 min
- Total execution time: 5.8 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-project-foundation-setup | 1 | 7min | 7min |
| 02-music-data-model-state | 4 | 16min | 4min |
| 03-basic-notation-editing | 9 | 36min | 4min |
| 03.1-music-model-richness | 6 | 24min | 4min |
| 03.2-transcription-pipeline | 6 | 36min | 6min |
| 06-export-capabilities | 6 | 17min | 3min |
| 07-creative-input-methods | 6 | 23min | 4min |
| 07.1-multi-track-foundation | 7 | 28min | 4min |
| 07.2-frontend-refactoring | 4 | 15min | 4min |
| 07.3-code-quality-foundation | 3 | 6min | 2min |
| 07.4-bug-fixes-stability | 8 | 24min | 3min |

| 07.5-business-logic-extraction | 6 | 18min | 3min |
| 08-instruments-sound-library | 8 | 18min | 2min |
| 08.1-expanded-instrument-library | 3 | 9min | 3min |
| 09-quality-improvements | 7 | 20min | 3min |
| 10-core-features-expansion | 10 | 32min | 3min |
| 11-cdn-asset-hosting-completion | 4 | 24min | 6min |

| 12-backend-multi-instrument-rendering | 5 | 91min | 18min |
| 13-testing-benchmarks | 3 | 9min | 3min |

**Recent Trend:**
- Last 5 plans: 13-05 (3min), 13-04 (3min), 13-02 (3min), 12-05 (16min), 12-04 (3min)
- Trend: Phase 13 complete - CI pipeline enhanced with accuracy tests and benchmarks

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

**From PROJECT.md:**
- All three platforms for v1: Cross-platform approach keeps codebase manageable
- Audio export free, MIDI/PDF paid: Everyday users get shareable output, professionals pay for workflow features
- Humming + tapping for v1 creative inputs: Most accessible methods that don't require musical knowledge
- Lightweight on-device audio, HQ server rendering: Start with simple piano on-device for instant feedback

**From Phase 01 execution:**
- Turborepo 2.x 'tasks' field instead of 'pipeline' (breaking change requirement)
- ESLint legacy format (.eslintrc.js) for Expo SDK 52 compatibility
- Hoisted node_modules for React Native compatibility (node-linker=hoisted)
- Workspace protocol for cross-package dependencies (workspace:*)

**From Phase 02 execution:**
- Duration as numerator/denominator fraction (handles tuplets, JSON-serializable)
- Discriminated unions with `type` property for Note/Rest/Chord/Tuplet
- schemaVersion: number in Composition from day 1 for migrations
- Fraction.js bigint-to-number conversion for JSON serialization
- Tuplet effective duration = written * (normal/actual) for ratio handling
- Factory ID generation: timestamp + counter pattern (sufficient for dev)
- Zundo temporal middleware limit 100 actions for undo/redo
- Platform.OS check for cross-platform storage (AsyncStorage vs localStorage)
- Atomic selectors pattern for preventing unnecessary re-renders
- Mock Platform.OS as 'android' in tests to avoid localStorage in node environment

**From Phase 03 execution:**
- Font loading via MusicFontAssets interface for platform flexibility
- VexFlow at workspace root, RN-specific packages in mobile
- Peer dependencies for rendering packages instead of direct deps
- VexFlow Voice uses camelCase (numBeats/beatValue) not snake_case
- Rest position: b/4 for treble, d/3 for bass clef
- Staff line numbering: 0=top line, positive=down, negative=ledger above
- Layout config with defaults pattern for configurable rendering
- Dynamic require for vexflow-react-native-svg with View fallback for web
- First track/part/voice simplified data path for basic editing
- showClef on first measure of each line, time/key sig on first measure only
- Cursor beatPosition as Duration fraction for sub-beat precision
- Spring animation (damping 20, stiffness 300) for cursor X movement
- Content offset 70px first on line, 10px otherwise for cursor positioning
- Six common time signatures for picker (4/4, 3/4, 2/4, 6/8, 2/2, 3/8)
- Keys organized by sharps/flats sections in picker UI
- Separate trigger buttons for toolbar integration pattern
- External cursor ownership - NotationEditor owns cursor via useCursor, passes to ScoreView
- GestureHandlerRootView wrapper required for gesture support in screens
- VexFlow requires explicit Dot modifier for dotted notes (duration string 'd' suffix alone insufficient)

**From Phase 03.1 execution:**
- Web app (apps/web) used for development instead of music-renderer package
- VexFlow 5 uses camelCase: numNotes, notesOccupied, firstIndexes, lastIndexes
- Tempo rendering via StaveTempo modifier on first stave
- Pedal markings via PedalMarking.createSustain with start/end StaveNotes
- Ties via StaveTie with firstNote/lastNote references
- Tuplets via Tuplet wrapper with numNotes and notesOccupied
- Grace notes via GraceNoteGroup modifier attached to main note
- Dynamic playback maps ppp-fff to MIDI velocity 16-127
- Articulation playback applies duration multipliers (staccato 50%, fermata 150%)
- Grace notes play as 1/16th notes just before main note (-15 velocity)
- Feature Test demo includes all features for visual/audio verification

**From Phase 03.2 execution:**
- @tonejs/midi for MIDI parsing instead of raw MIDI file parsing
- Two-stage parsing: parseMidiFile extracts all data, extractMeta provides high-level metadata
- Default values for missing meta events: 120 BPM tempo, 4/4 time signature
- Key signature confidence=1.0 for explicit meta events, <1.0 for future inference
- ParsedMIDI as comprehensive parsed data structure
- MetaData as simplified metadata interface with sensible defaults
- Tie detection with gap tolerance (default 10 ticks) for MIDI timing imprecision
- Confidence scoring for ties: 1.0 for no gap, linear decrease to 0.7 at maxGapTicks
- Tuplet detection using sliding window with timing tolerance
- Confidence scoring for tuplets: 1.0 for perfect timing, degrades with error
- 0.5 minimum confidence threshold for tuplet detection
- Dynamics mapping: percentile mode when velocity range < 50
- Dynamic markings only created where dynamics change
- Key detection: Krumhansl-Schmuckler algorithm with duration-weighted pitch histogram
- Minor keys use relative major fifths (A minor = fifths 0, same as C major)
- Natural minor vs relative major requires tonic emphasis for disambiguation
- Check key.key truthy for valid key signatures (@tonejs/midi round-trip issue)
- TranscriptionResult uses core types KeySignature (fifths/mode) for interop

**From Phase 06 execution:**
- jsPDF with svg2pdf.js for vector PDF generation - preserves quality
- Side-effect import pattern: import 'svg2pdf.js' adds .svg() to jsPDF prototype
- A4 default (595.28 x 841.89 pt) with Letter option for international support
- 72pt margins (1 inch) as default document margins
- js-synthesizer for FluidSynth WASM - cross-platform synthesis without native binaries
- fluent-ffmpeg for MP3 conversion - requires system FFmpeg installation
- Quality presets: standard (128k/44100Hz), high (192k/48000Hz), studio (320k/96000Hz)
- Soundfont path via SOUNDFONT_PATH env var or options parameter
- FFmpegNotFoundError with platform-specific installation instructions
- Default velocity 80 when not specified in Composition for MIDI export
- Velocity conversion: 0-127 to 0-1 for @tonejs/midi API
- CC values normalized 0-1 (not 0-127) for @tonejs/midi control changes
- Key signature round-trip has known @tonejs/midi limitation (key may be undefined)
- Lazy initialization for synthesizer in backend - only load soundfont on first export request
- 50mb JSON body limit in Express for large compositions
- ArrayBuffer type assertions needed for Node.js Buffer.slice() return types
- Vite uses import.meta.env (VITE_API_URL), not process.env
- Separate CSS files pattern for web components
- Unicode symbols for play/pause instead of emoji for cross-platform

**From Phase 07 execution:**
- creative-input package at packages/creative-input for shared pitch/rhythm/quality utilities
- MIDI math for pitch conversion: midiNote = 12 * log2(freq/440) + 69
- Vocal range bounds: C2 (MIDI 36) to C6 (MIDI 84) for frequencyToPitch
- SNR thresholds for quality: excellent >= 18dB, good >= 15dB, acceptable >= 10dB, poor >= 5dB
- Clarity-weighted averaging in PitchBuffer for pitch smoothing
- Median interval for BPM estimation in TapTracker (robust to outliers)
- Duration grid constant (DURATION_GRID) for quantization lookup
- Creative input components in apps/web/src/components/creative/ directory
- Piano keyboard 2-octave default (C3-B4) for reasonable screen space
- Computer keyboard shortcuts: a-j for white keys, w/e/t/y/u for black keys
- Direct audio-bridge integration for component-level audio playback
- White/black key layering with absolute positioning for black keys
- Rhythm tapper manual BPM control by default - user controls with option to use estimated
- Rhythm tapper sets selected duration when applied - integrates with note input flow
- Space key shortcut for hands-free rhythm tapping
- pitchy library for Web Audio pitch detection - FFT-based autocorrelation
- Clarity threshold 0.9 for accepting pitches - filters noise effectively
- Buffer size 5 for pitch smoothing - balances responsiveness vs stability
- HummingRecorder reuses handlePianoInput callback - same note creation as keyboard
- Pitch editing by semitone steps (+/- 1 or +/- 12 for octave) in HummingReview
- Quality warning threshold: average clarity < 0.85 triggers warning message
- Review-before-commit UI pattern: show detected results, allow editing, then accept

**From Phase 07.1 execution:**
- InstrumentDefinition type with clef, range, transposition, soundfont metadata
- ClefType union: treble, bass, alto, tenor, percussion
- Stave interface for multi-staff instruments (piano treble+bass)
- 8 instruments in registry: piano, violin, viola, cello, flute, clarinet, trumpet, trombone
- getInstrument(id), getInstrumentsByFamily(family), getAllInstruments() helpers
- createStave(clef) factory for stave creation
- createTrack signature: instrumentId first required param, name optional second param
- createTrack auto-creates staves from instrument's defaultClefs
- migrateTrackToStaveStructure for converting legacy parts-based tracks
- Track playback controls volume, pan, muted, solo now required (not optional)
- Volume clamped 0-1, pan clamped -1 to 1 in setTrackVolume/setTrackPan actions
- Track selection via editorStore: selectedTrackId, selectedStaveIndex, selectedVoiceIndex
- Track-aware operations default to first track if none selected for backward compatibility
- setEditingContext for setting all three selection values atomically
- getEditingTarget helper supports both staves (new) and parts (legacy) structures
- CLEF_CONFIG with reference pitch and line for each clef type
- Clef pitch lookup tables: BASS_CLEF_PITCHES, ALTO_CLEF_PITCHES, TENOR_CLEF_PITCHES
- linePositionToPitch accepts clef parameter for clef-aware pitch conversion
- REST_POSITIONS per clef type for correct rest placement in all clefs
- ScoreView multi-track rendering with getTrackStaveInfo helper
- Track names displayed at start of first system on first stave
- Support both legacy parts and new staves structure in getTrackMeasures
- StaveInfo extended with trackId and staveIndex for click-to-track mapping
- Selection highlight drawn as light blue rectangle behind selected track stave
- Selection indicator dot drawn next to track name in first system
- Auto-select first track on composition load to ensure editing always has target
- onTrackSelect callback pattern for parent notification of track change
- Singleton InstrumentLoader pattern for global instrument cache
- SplendidGrandPiano for piano (high quality), Soundfont for others
- Fallback to piano if instrument fails to load
- Track volume applied as velocity multiplier (0-1 scaled to MIDI range)
- Solo tracks override non-soloed when any track is soloed
- ScheduledNote.trackId for track association in multi-track playback
- getActiveTracks(tracks) for mute/solo filtering

**From Phase 07.2 execution:**
- Mock CollectedNote and StaveInfo to test rendering without VexFlow DOM
- Pure functions (countRenderedNotes, findStaveAtPosition, etc.) testable in isolation
- pnpm overrides for React version deduplication across monorepo (fixes @testing-library/react conflicts)
- renderHook from @testing-library/react for hook testing with act() for state updates
- vi.useFakeTimers for polling behavior tests with advanceTimersByTime
- Consolidated rendering utilities in rendering/vexflowHelpers.ts (LAYOUT, elementToStaveNote, calculateMeasureWidth)
- Deleted legacy utils/vexflowRenderer.ts and utils/musicTheory.ts re-export shims
- All rendering modules import from ./vexflowHelpers not ../utils/vexflowRenderer
- usePlaybackState hook for playback state (metronome, instrument, played count)
- usePlaybackCountPolling hook for consistent polling behavior during playback
- Keep notesRenderedCount local (set by ScoreView callback, not playback-related)

**From Phase 07.3 execution:**
- ApiError class with statusCode and userMessage for structured API errors
- Error message mapping: Record<number, string> for status-to-message lookup
- Network errors use statusCode 0 to distinguish from HTTP errors
- instanceof ApiError pattern for extracting userMessage in catch blocks
- Export-specific error messages differ from general API messages (context-appropriate)
- Logger utility with LogLevel, LogContext, formatMessage, and logger object
- formatMessage produces `[ISO timestamp] LEVEL message | context` format
- debug() only logs in non-production (NODE_ENV check)
- Web app logger wrapper at utils/logger.ts re-exports from music-engine
- Logger pattern: logger.error('Message', error, { component, action, ...context })

**From Phase 07.4 execution:**
- react-error-boundary v6 for type-safe error boundaries
- getErrorMessage helper for unknown error type handling (instanceof Error check with string fallback)
- ErrorBoundary wrapping pattern: wrap main content with FallbackComponent prop
- ErrorFallback provides Try again (resetErrorBoundary) and Reload page options
- Focus-aware keyboard shortcuts: check document.activeElement (INPUT/TEXTAREA/contentEditable) before handling
- AbortController for event listener cleanup: use signal option in addEventListener, abort in cleanup
- Operation lock pattern for async handlers: use ref + early return + try/finally

**From Phase 07.5 execution:**
- Pitch conversion utilities: always import from music-engine, never implement locally
- shiftPitchBySemitones handles MIDI bounds (0-127) internally
- pitchToString handles double sharps/flats correctly
- msToDuration/durationToMs utilities in music-engine for ms/Duration conversion
- Denominator 16 for raw ms conversion provides reasonable precision
- Optional quantization via options object pattern for duration utilities
- 50ms threshold for noise filtering in duration conversion (cleaner than beat-based threshold)
- HummingReview uses msToDuration from music-engine for consistent duration handling
- Beat calculation: use getElementBeatPosition from music-engine, not inline loops in components

**From Phase 08 execution:**
- soundfontLibrary field in InstrumentDefinition: 'vcsl' | 'gm' determines smplr class
- VCSL (Versilian) as default for all orchestral instruments (high quality, CC0 licensed)
- GM variants with -gm suffix for A/B quality comparison testing
- InstrumentLoader uses Versilian class for vcsl, Soundfont class for gm
- Piano continues to use SplendidGrandPiano (special case, ignores library param)
- Cache key includes library: ${baseId}-${library} for VCSL/GM coexistence
- getAllInstruments() returns VCSL only, getGMInstruments() for GM variants
- getInstrumentsByFamily(family, includeGM?) excludes GM by default
- 21 VCSL instruments: piano + 4 strings + 6 woodwinds + 4 brass + 6 percussion
- 16 GM variants for testing (excludes piccolo, english-horn, glockenspiel, tubular-bells)
- Howler.js for sound effect playback (simpler API than Web Audio for one-shot audio)
- SoundEffectLoader singleton pattern matching InstrumentLoader
- Sound effect types in audio-bridge/src/types.ts (SoundEffect, SoundEffectLoadOptions, SoundEffectPlayOptions)
- Preview mode auto-stops previous preview (playPreview/stopPreview)
- Volume clamping 0-1 in setVolume()
- SoundEffectDefinition: id, name, category, tags, url, loop, duration, description
- 11 starter effects: 3 cinematic, 5 nature, 3 urban
- URL pattern /sounds/{category}/{id}.mp3 for sound file organization
- getSoundEffectsByCategory for category browsing, searchSoundEffects for search
- InstrumentPreview component with shouldStop prop for coordination
- Middle C (MIDI 60) for 1 second as preview note
- Previous preview stops automatically when new one starts
- useInstrumentLoading hook for tracking instrument loading progress
- Sequential loading (vs parallel) for per-instrument progress tracking
- isReady defaults true until preload() called (ready-by-default pattern)
- AbortController cleanup on unmount or re-preload
- Hook barrel export at apps/web/src/hooks/index.ts
- InstrumentBrowser: unified tabbed modal for Instruments and Sound Effects selection
- VCSL shown by default in browser (higher quality), GM accessible via toggle for testing
- Family filters only shown for VCSL library (GM shows all variants together)
- Library toggle pattern: VCSL (HQ) / GM (Test) for A/B quality comparison
- SoundEffectPicker: category filters (cinematic/nature/urban), search, preview
- Green color (#5d8a4a) for sound effect active states vs blue for instruments
- Preview limited to 5 seconds max for long/looping sound effects
- Loop indicator (&#8635;) visible for looping effects in picker

### Roadmap Evolution

- Phase 3.1 inserted after Phase 3: Music Model Richness (URGENT) - enhance types for fuller expression
- Phase 3.2 inserted after Phase 3.1: Transcription Pipeline (URGENT) - improve MIDI transcription accuracy
- Reason: Gap analysis during MIDI transcription revealed model limitations and transcription coverage gaps
- Approach: Small incremental improvements with manual testing before each next step
- Phase reordering (2026-01-31): Moved Authentication from Phase 7 to Phase 9 to prioritize feature development
  - New order: 7=Creative Input, 8=Freemium, 9=Auth, 10=Deployment
  - Rationale: Auth adds development friction without feature value; defer closer to launch
- Phase restructure (2026-01-31): Platform-first approach before business features
  - New order: 8=Web Usability, 9=iOS, 10=Android, 11=Freemium, 12=Auth
  - Rationale: Get each platform to launchable state before adding monetization/accounts
  - Split cross-platform deployment into separate iOS and Android phases
- Phase 7.1 inserted after Phase 7: Multi-Track Foundation (INSERTED)
  - Reason: Foundation for professional multi-instrument compositions
  - See: .planning/instrument-architecture.md and .planning/architecture.md
  - Enables: Orchestral/ensemble compositions, proper instrument support
- Phase 7.2 inserted after Phase 7.1: Frontend Refactoring (INSERTED)
  - Reason: Code review revealed significant duplication and tightly-coupled rendering
  - See: .planning/refactoring-execution.md for work already completed outside GSD
  - Enables: Alternative views, additional input methods, easier Phase 8+ UX changes
  - Partial work: R1-R8 phases done (ScoreView 810→520 lines, modules extracted)
- Phase 7.3 inserted after Phase 7.2: Code Quality Foundation (INSERTED)
  - Reason: Technical foundation (API errors, pitch consolidation, logging) needed before UX work
  - Strategic shift: Focus on core quality and interfaces before adding UX polish
  - Moved from Phase 8 prerequisites to enable rapid iteration on core features
- Phase 7.4 inserted after Phase 7.3: Bug Fixes & Stability (INSERTED)
  - Reason: Codebase analysis identified 29 UX bugs (14 high severity)
  - Focus: Race conditions in play/pause, memory leaks, async cleanup, error boundaries
  - Goal: Stable foundation before UX polish
- Phase 7.5 inserted after Phase 7.4: Business Logic Extraction (INSERTED)
  - Reason: Analysis showed tight coupling - music theory logic scattered in components
  - Focus: Extract beat calculation, duration math, pitch conversion to music-engine
  - Goal: UX becomes thin layer over clean interfaces, enabling swappable UI
- Major roadmap expansion (2026-02-02): Added 5 new phases before deployment phases
  - Phase 8: Instruments & Sound Library - New frontend instruments, HQ backend instruments, soundbites (helicopter, etc.)
  - Phase 9: Quality Improvements - Sound quality, latency, transcription accuracy, creative input polish, complex MIDI testing
  - Phase 10: Core Features Expansion - Drum beats, piano roll, DAW integration, track layering, repeatable sections
  - Phase 11: Testing & Benchmarks - MIDI/DAW/notation accuracy benchmarks, regression testing, CI pipeline
  - Phase 12: AI Features - AI-powered composition assistance (scope TBD - to be brainstormed)
  - Former phases 8-12 renumbered to 13-17 (Web Usability, iOS, Android, Freemium, Auth)
- Phase 8.1 inserted after Phase 8: Expanded Instrument Library
  - Reason: VCSL and GM have many more notation-standard instruments not yet in the app
  - Adds: harp, alto/tenor sax, guitar, bass, recorder, harpsichord, celesta, pipe organ
  - Builds on Phase 8 infrastructure (registry, loader, browser)
- Phase 10.1 inserted after Phase 10: Audio Timeline & Sample Layering
  - Reason: Sound effects browser (Phase 8) has no composition integration — browse/preview only
  - App is a music creation system, not just notation — needs DAW-like audio timeline for non-notation content
  - Builds on Phase 10's piano roll, drum editor, and track layering foundation
  - Enables: sound effect placement, sample/loop import, mixed notation+audio export

### Pending Todos

- ~~**Complete CDN asset migration (Phase 11)**~~ DONE — All audio assets on self-hosted R2. VCSL (306 files), DrumMachine TR-808 (233 files), Salamander (3-part, 708 MiB) uploaded. smplr patched. Custom domain deferred to Phase 14.
- **Backend multi-instrument rendering (Phase 12)** - Backend currently renders all tracks as piano. Need VCSL SFZ + GM SF2 on R2 (~5-6 GB total), per-instrument SFZ mapping in export pipeline, mixed sfizz/FluidSynth rendering. Depends on Phase 11 manifest system. See Phase 12 in ROADMAP.md.
- **Build audio verification tool** - Python/librosa tool that takes WAV export + composition JSON, verifies pitch accuracy, onset timing, tempo, duration, clipping. First plan in Phase 13. Uses existing stem export + composition data model.

### Completed Todos

- ✓ **Fix pause/resume playback timing** - Fixed by tracking scheduler index + updating pausedNotes on resume. Commits: 965ea46, fda7d7d
- ✓ **Add note count debug UI** - Implemented debug panel showing Model/Rendered/Played counts with sync verification indicator. Panel shows green checkmark when all match after playback. Commits: 21bdf73, b16455b, bb29f53

### Blockers/Concerns

None yet.

### Known Bugs (Deferred Investigation)

None currently.

**From Phase 08.1 execution:**
- VCSL instrument additions: add to registry.ts, then add VCSL_MAP entry in instrumentLoader.ts
- Harp placed in 'plucked' family (existing family in INSTRUMENT_FAMILIES)
- Tenor saxophone transposition 14 (Bb instrument sounding octave + major 2nd lower)
- VCSL paths verified from sfz_files.json: use full path like 'Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato'
- GM instruments for non-VCSL: alto-saxophone, guitars, bass, celesta use SOUNDFONT_MAP
- Electric bass uses 'electric_bass_finger' GM mapping (most common bass technique)
- Celesta uses grand staff (treble+bass) despite being in percussion family
- Octave-transposing instruments (guitars, bass, celesta) use transposition=-12
- Total instruments now 32 (27 primary + 4 GM variants + piano special case)

**From Phase 09 execution:**
- FFT_SIZE 4096 for humming (better low-frequency resolution for 100-400 Hz vocal range)
- Clarity threshold 0.65 for humming (vs 0.8 for instruments) - humming has lower signal clarity
- Buffer size 2 for faster response (vs 3) - enables quicker pitch detection during humming
- Semitone threshold 1.5 (vs 1.0) - accommodates natural vocal pitch variance from breath control
- PDF font registration: call doc.setFont('helvetica', 'normal') BEFORE doc.svg() in jsPDF
- Built-in jsPDF fonts (helvetica, times, courier) need no addFont() calls
- Test call order with mock.invocationCallOrder to verify function call sequence
- Velocity curve: square (x^2) as default for musical dynamics feel
- applyVelocityCurve(velocity, curve): normalize to 0-1, apply curve, scale back to 0-127
- Identical velocityCurve.ts in audio-bridge and audio-renderer for frontend/backend consistency
- Module-level state pattern: getVelocityCurve()/setVelocityCurve() for runtime configuration
- Backend reverb: convolution with synthetic impulse response (exponentially decaying white noise)
- Reverb params: decay=2.0, wetMix=0.15 (15% wet) matches frontend Web Audio API reverb
- applyReverbToWav(wavBuffer, options): parses WAV, applies reverb, re-encodes to 16-bit stereo
- Direct convolution (time-domain) O(n*m) - acceptable for composition-length audio
- Reverb applied after WAV rendering, before MP3 conversion in exportService
- CORS configuration: specific origins in dev, CORS_ORIGIN env var for production
- exposedHeaders: ['Content-Disposition', 'Content-Length'] for file download access
- Request logging middleware for export endpoints: method, path, content-type, origin
- Backend music-engine removal: avoid react-native via direct imports from specific modules
- midi-exporter uses direct imports (music-engine/src/pitchUtils) not barrel exports
- checkExportHealth(timeoutMs) in apiClient.ts for proactive export service availability checks
- Health check returns boolean (true/false) not error - for non-blocking UI integration
- Complex MIDI fixtures via programmatic generation with @tonejs/midi (controlled, reliable tests)
- Multi-track MIDI creates separate app tracks (not merged into one piano track)
- Time signature changes preserved in composition.timeSignatureEvents
- Dense passages (64 16th notes) process in < 50ms

**From Phase 10-01 execution:**
- ViewMode type: 'notation' | 'piano-roll' | 'drum-grid' for per-track view switching
- viewMode is optional field on Track (defaults to notation behavior)
- Section type: named song parts with measure range and color
- ArrangementBlock: positioned section instance with optional transpose
- Arrangement: blocks array with optional loop region (loopStart/loopEnd in beats)
- Position in beats (not measures) for arrangement timeline precision
- All new Composition fields optional for backward compatibility

**From Phase 10-02 execution:**
- DrumSound: id, name, midiNote, shortLabel for UI and playback
- DrumKit: id, name, category (acoustic/electronic/world/custom), sounds array
- DrumPattern: step sequencer grid as Record<string, Record<number, number>>
- StepsPerBar: 8 | 16 | 32 valid step subdivisions
- ACOUSTIC_KIT: 9 sounds (kick, snare, hi-hats, toms, crash, ride) with GM MIDI notes
- ELECTRONIC_KIT: 8 sounds (808-style kick, snare, clap, hats, cowbell, rim, tom)
- getDrumKit(id) and getAllDrumKits() helpers in music-engine/drums
- drumPatternToScheduledNotes: converts pattern grid to playable ScheduledNote array
- createEmptyPattern: initializes blank pattern with UUID and grid
- togglePatternStep: immutable grid update for step sequencer interaction
- midiToPitch conversion for proper Pitch type in ScheduledNote (not string)

**From Phase 10-03 execution:**
- DrumSequencer component: step grid with sounds as rows, steps as columns
- Click-to-toggle cells for adding/removing drum hits
- Velocity adjustment via vertical drag on active cells
- CSS custom property --velocity-opacity for velocity-based cell opacity
- KitSelector dropdown for switching between drum kits
- Steps selector for 8/16/32 steps per bar
- Visual markers for bar/beat boundaries in grid
- Current step highlight via currentStep prop for playback position
- onPlayPattern callback pattern for playback integration
- Barrel export at components/editors/index.ts
- Demo patterns (rock, electronic) in drumSequencerDemo.ts

**From Phase 10-04 execution:**
- PianoRollNote interface: absolute beat positions (startBeat, durationBeats) for DAW-style editing
- compositionNotesToPianoRoll: converts measure structure to flat PianoRollNote array
- pianoRollToCompositionNotes: reconstructs measures from piano roll notes
- Piano roll MIDI range: C2-C7 (MIDI 36-96) covers 5-octave practical range
- Duration quantization: resize snaps to 16th notes (0.25 beats)
- Velocity visualization: higher velocity = more opaque note (0.5-1.0 opacity range)
- VelocityLane component: draggable bars for per-note velocity editing (1-127)
- Resize handle on right edge of notes for duration editing
- MVP scope: velocity lane only; pitch bend, mod wheel, sustain pedal lanes deferred

**From Phase 10-05 execution:**
- Section CRUD: addSection, updateSection, deleteSection, getSections store actions
- Arrangement CRUD: addArrangementBlock, moveArrangementBlock, updateArrangementBlock, deleteArrangementBlock, setLoopRegion, getArrangement
- Arrangement blocks auto-sort by positionBeats on add/move for consistent timeline order
- deleteSection cascades to remove any arrangement blocks referencing that section
- calculateArrangementDuration: computes total beats from arrangement and sections
- flattenArrangement: converts arrangement to linear measure sequence for playback
- SECTION_COLORS: 8-color palette for section visual distinction
- getNextSectionColor: picks first unused color for new sections

**From Phase 10-07 execution:**
- ArrangementView: horizontal timeline with beat grid and measure markers
- BEAT_WIDTH = 20px for timeline scaling
- TRACK_HEIGHT = 40px for section block height
- SectionBlock: draggable colored rectangles with auto-contrast text
- Mouse drag with grid snapping via Math.round(x / beatWidth) * beatWidth
- Luminance-based text color: threshold 0.5 for black/white selection
- SectionEditor panel: name, length, startMeasure, and 8-color picker
- Delete section with confirmation cascades to remove arrangement blocks
- Keyboard delete (Delete/Backspace) for selected blocks

**From Phase 10-06 execution:**
- setTrackView store action: updates track.viewMode in composition state
- TrackViewToggle component: button group for switching track view modes
- Instrument-aware view options: percussion gets Grid/Staff, others get Staff/Piano
- Conditional rendering in NotationEditor based on selected track's viewMode
- Local drum pattern state: patterns stored in component state keyed by track ID
- PianoRoll measures sync: handlePianoRollMeasuresChange updates composition

**From Phase 10-08 execution:**
- stemExport.ts: client-side stem rendering with OfflineAudioContext
- exportStem/exportAllStems functions with progress callbacks
- audiobuffer-to-wav library for WAV encoding
- MVP limitation: oscillator placeholder sounds (timing accurate, sound simplified)
- MP3 falls back to WAV with console warning (needs lamejs for client-side encoding)
- StemExportModal: track checkboxes, format radio buttons, progress per track
- Export Stems option added to ExportDropdown menu

**From Phase 10-09 execution:**
- ClipboardData types: elements, measures, drum-pattern with version field
- MUSIC_COMPOSER_CLIPBOARD: marker prefix for identifying music data in system clipboard
- serializeForClipboard, serializeDrumPatternForClipboard for clipboard write preparation
- copyToClipboard/pasteFromClipboard use navigator.clipboard API
- prepareElementsForPaste, prepareDrumPatternForPaste regenerate IDs to prevent collisions
- useClipboard hook with hasData state tracking updated on window focus
- Ctrl+C copies selected element (notation/piano-roll) or drum pattern (drum-grid)
- Ctrl+V pastes at cursor (elements) or replaces pattern (drum-grid)
- Context-aware clipboard: behavior adapts to current track viewMode

**From Phase 12-02 execution:**
- BACKEND_INSTRUMENT_GAIN: all 129 entries at 1.0 baseline, calibration deferred until SFZ libraries on R2
- BACKEND_INSTRUMENT_MAP: 129 entries (128 GM + drum-kit) mapping to SFZ paths across 10 source libraries
- BackendInstrumentMapping interface: sfzRelativePath, library, gain
- getBackendInstrumentMapping(): resolves instrument ID to SFZ path + library + gain, unknown defaults to piano
- resolveInstrumentSfzPath(instrumentId, soundfontsDir): builds full path within soundfonts directory
- getRequiredLibraries(instrumentIds): returns Set of library IDs needed for a composition
- Manifest v2: removed sfzFile field, added all 10 libraries, empty sha256 = not yet uploaded
- Download script skips empty-sha256 libraries gracefully, validates extractDir non-empty after extraction
- SFZ paths are provisional -- must verify against actual extracted library contents when packaged

**From Phase 12-03 execution:**
- sfizz track number = composition track index + 2 (meta=1, first note=2 in sfizz 1-indexed scheme)
- amix normalize=0 preserves calibrated per-instrument gain (no auto-normalization)
- SOUNDFONTS_DIR env var replaces SALAMANDER_SFZ_PATH, defaults to './soundfonts'
- mixWavStems: single-stem shortcut returns buffer directly (no ffmpeg)
- applyGainToWav: gain=1.0 shortcut returns buffer directly (no ffmpeg)
- Export pipeline order: per-track sfizz render -> per-instrument gain -> mix stems -> reverb -> peak normalize -> format convert

**From Phase 12-01 execution:**
- compositionToMultiTrackMidi: one MIDI track per composition track for backend sfizz rendering
- INSTRUMENT_GM_PROGRAM: Record<string, number> maps all 128 GM instrument IDs to program numbers
- extractNotesForTrack: per-track note extraction (refactored from extractNotes for DRY)
- Channel assignment: non-drum tracks 0-8, 10-15 (skip channel 9); modulo-15 wrap for >15 tracks
- Drum-kit tracks always on MIDI channel 9 with program 0 (GM standard)
- setupMidiHeader and addExpressionEvents shared helpers for single/multi-track export
- Expression events (pedal, volume, hairpin) applied to first track only in multi-track mode
- compositionToMidi unchanged for backward compatibility (client-side export)

**From Phase 11 execution:**
- pnpm patchedDependencies for smplr@0.16.4 to override hardcoded VCSL and DrumMachine URLs
- Only TR-808 patched in DrumMachine INSTRUMENTS map (only drum kit the app uses)
- Hand-crafted patch file approach (unified diff format) works with pnpm patching system
- VCSL mirror on R2 at vcsl/ prefix, DrumMachine TR-808 at drum-machines/TR-808/ prefix
- All 4 frontend instrument classes (Soundfont, SplendidGrandPiano, Versilian, DrumMachine) now load from R2
- SUSTAINED_INSTRUMENTS exported from instrumentLoader to fix pre-existing unused variable build error

**From Phase 13-01 execution:**
- evaluateNoteAccuracy computes precision/recall/F-measure with configurable onset/offset/pitch tolerance
- 50ms default onset tolerance per mir_eval standard for note matching
- Offset tolerance: max(50ms, 20% of reference duration) per mir_eval standard
- Greedy onset-based matching: each note matches at most once, sorted by onset time
- NoteEvent interface: midi, onsetSec, offsetSec for cross-system accuracy evaluation
- parsedNotesToNoteEvents bridges ParsedMIDI format to accuracy NoteEvent format
- Baseline scores: F=1.000 note accuracy, 92.3% key detection, 100% rhythm quantization

**From Phase 13-07 execution:**
- Iterative bit-reversal FFT over recursive for better memory efficiency with large arrays
- Hann windowing for spectral analysis to reduce spectral leakage at window boundaries
- Spectral flux with half-wave rectification for onset detection (positive energy increases only)
- 0.9999 clipping threshold to account for floating point rounding in 16-bit quantization
- 10ms sliding window for silence detection RMS computation
- 85% energy threshold for spectral rolloff (standard MIR value)
- Synthetic WAV generation in tests via createTestWav helper (no external audio files)

**From Phase 13-06 execution:**
- GeneratorEntry interface: { name, description, midi } for benchmark MIDI generators
- 17 generators across 6 categories: dynamics(3), pedal(3), polyphony(3), tempo(3), articulation(2), edgeCases(3)
- Tick-based note placement for tempo-varying MIDI (avoids time-to-tick conversion ambiguity)
- CC64 values normalized 0-1 for @tonejs/midi (not 0-127)
- Removed type:module from benchmarks/package.json for @tonejs/midi CJS compatibility
- ALL_GENERATORS array pattern for batch MIDI file generation
- benchmarks/midi/output/ gitignored; generators are source of truth

**From Phase 13-05 execution:**
- continue-on-error for accuracy and benchmark CI steps so report failures do not block CI
- Concurrency group for benchmarks workflow prevents overlapping runs for consistent results
- Marker-based README replacement (ACCURACY-SCORES-START/END) for idempotent score updates
- README seeded with project overview, architecture, testing commands, and accuracy markers
- update-readme-badge.ts reads accuracy.json and builds formatted markdown table between markers

**From Phase 13-04 execution:**
- Playwright notation accuracy tests use notation- prefix on snapshot names for independent baselines
- AccuracyScore/AccuracyReport types for structured accuracy score aggregation
- 5% degradation threshold (score < baseline * 0.95) for regression detection
- run-accuracy.ts aggregates midi-transcriber, midi-exporter, music-engine, and Playwright test suites
- Baseline comparison via benchmarks/results/baseline.json (copy accuracy.json to set baseline)
- tsx added as explicit root devDependency for TypeScript script execution
- ESM import.meta.url pattern for __dirname in benchmarks scripts

## Session Continuity

Last session: 2026-03-01
Stopped at: Completed 13-05-PLAN.md (CI Pipeline Enhancement + README Accuracy Scores) - Phase 13 complete
Resume file: .planning/phases/13-testing-benchmarks/13-05-SUMMARY.md

### Active Refactoring (2026-02-15)

**Context:** Deep codebase analysis identified 6 refactoring phases (R0-R6). Full plan at `.planning/refactoring-plan-v2.md`.

**Uncommitted work exists** — 3 new hooks + demo lazy-loading registry written but not committed:
- New hooks: `useClickOutside`, `useOperationLock`, `usePreviewPlayback` in `apps/web/src/hooks/`
- Demo files copied to `utils/demos/` but old copies in `utils/` NOT YET DELETED
- 5 components modified to consume new hooks
- No tests have been run on the uncommitted changes

**R0 (current):** Validate uncommitted work, delete old demo files, run tests, commit.
**Then:** R1 (cross-package duplication), R2 (NotationEditor decomp), R3 (CSS tokens), R4 (hook splits), R5 (package boundaries), R6 (component consolidation).

**Prior committed refactoring (same session, 2026-02-15):**
- `f5908f4` — Consolidated duplicated utilities, extracted 4 pure functions from useCompositionActions
- `938cc14` — Split compositionStore (691→167 LOC), moved uiStore to app level
