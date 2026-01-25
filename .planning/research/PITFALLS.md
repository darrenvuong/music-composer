# Critical Pitfalls for Cross-Platform Music Composition Apps

Research Date: 2026-01-25
Milestone: greenfield
Dimension: Common mistakes and critical errors to avoid

## Executive Summary

Cross-platform music composition apps face unique challenges that intersect audio engineering, real-time performance, and complex domain modeling. The most catastrophic failures occur when teams underestimate platform audio differences, treat audio latency as a post-launch optimization, or attempt to build comprehensive music notation without domain expertise.

## 1. Audio Latency & Real-Time Performance

### Pitfall 1.1: Treating Audio Latency as a Post-Launch Optimization

**What Goes Wrong:**
- Teams build the app architecture without low-latency audio as a foundational requirement
- User experience feels sluggish and unprofessional (>50ms latency makes rhythm input impossible)
- Architectural changes needed later are expensive or impossible without a rewrite

**Warning Signs:**
- Audio architecture decisions deferred to "later phases"
- No latency budget defined in technical specs
- Audio playback implemented with generic HTML5 `<audio>` tags or simple platform defaults
- No performance testing with actual audio workloads during prototyping

**Prevention Strategy:**
- Define latency budget BEFORE architecture phase: <20ms for professional feel, <50ms minimum acceptable
- Choose audio engine in Phase 1 (research), not during implementation
- Test latency on oldest supported devices (not just developer's laptop/iPhone)
- Implement real-time audio callback architecture from day one
- Budget for platform-specific optimizations (can't be truly "write once, run anywhere")

**Phase Mapping:**
- Phase 1: Research audio engines, define latency requirements
- Phase 2: Architecture must include audio engine selection and integration strategy
- Phase 3-4: Build with low-latency audio from start, not retrofitted

---

### Pitfall 1.2: Ignoring Platform-Specific Audio Interruptions

**What Goes Wrong:**
- iOS: Phone calls, Siri, other apps don't properly pause/resume audio
- Android: Wildly different audio focus behavior across manufacturers
- Web: Browser tab switching, autoplay policies break audio context
- Users lose work when audio session is interrupted

**Warning Signs:**
- No audio session management in technical design
- Testing only in ideal conditions (no interruptions)
- No handling for audio route changes (headphones unplugged)
- Crash reports related to audio state transitions

**Prevention Strategy:**
- Implement audio session observers from day one:
  - iOS: AVAudioSession interruption notifications
  - Android: AudioManager.OnAudioFocusChangeListener
  - Web: Page Visibility API + autoplay policy handling
- Auto-save state before every audio session change
- Test with: incoming calls, alarm interruptions, switching apps, pulling headphones
- Implement graceful degradation when audio context is stolen

**Phase Mapping:**
- Phase 2: Include interruption handling in audio architecture
- Phase 4: Must test interruption scenarios before any user testing
- Phase 5: Regression tests for all audio interruption patterns

---

### Pitfall 1.3: Buffer Size Mismatch Across Platforms

**What Goes Wrong:**
- iOS uses 256-512 sample buffers efficiently
- Android devices range from 128 to 4096 samples (fragmented)
- Web Audio API wants 128 samples but browsers add ~50-150ms buffering
- App works perfectly on dev's iPhone, unusable on mid-range Android

**Warning Signs:**
- Audio buffer size is hardcoded
- Only testing on one platform initially
- No adaptive buffer sizing logic
- Performance testing only on flagship devices

**Prevention Strategy:**
- Use smallest buffer size that doesn't cause glitches on target device
- Implement adaptive buffer sizing based on device capabilities
- Test matrix: iOS (256), Android flagship (256), Android mid-range (512-1024), Web (browser-dependent)
- Monitor buffer underruns in production with telemetry
- Web: Use AudioWorklet (not ScriptProcessorNode) for lowest latency

**Phase Mapping:**
- Phase 1: Research platform buffer size requirements
- Phase 3: Implement adaptive buffering before core audio features
- Phase 6: Production telemetry to catch buffer issues in the wild

---

## 2. Cross-Platform Audio API Differences

### Pitfall 2.1: Assuming "Cross-Platform" Means "Same Audio Stack"

**What Goes Wrong:**
- Web Audio API, iOS AVAudioEngine, and Android Oboe/AAudio are fundamentally different
- Audio synthesis primitives don't match across platforms
- Sample rates differ (44.1kHz vs 48kHz conflicts)
- Audio graph architecture patterns don't translate cleanly

**Warning Signs:**
- Plan assumes 90%+ code sharing for audio layer
- No abstraction layer designed for audio engine differences
- Single developer responsible for all platforms
- Audio code written for one platform first, "port" planned later

**Prevention Strategy:**
- Design audio abstraction layer FIRST that can wrap:
  - Web: Web Audio API (AudioContext, AudioNode graph)
  - iOS: AVAudioEngine or Core Audio
  - Android: Oboe library (not deprecated OpenSL ES or AudioTrack)
- Plan for 40-60% platform-specific audio code
- Each platform needs a specialist or dedicated learning time
- Use sample rate conversion library for 44.1k ↔ 48kHz mismatches
- Consider existing cross-platform libraries (JUCE, FMOD, Superpowered) vs building from scratch

**Phase Mapping:**
- Phase 1: Research whether to build abstraction layer or use existing framework
- Phase 2: Design abstraction layer interfaces before implementing any platform
- Phase 3-5: Implement platforms in parallel (not sequentially) to validate abstraction

---

### Pitfall 2.2: Web Audio Autoplay Policies Breaking UX

**What Goes Wrong:**
- Browsers block AudioContext.resume() until user gesture
- Users land on app, try to play audio, nothing happens
- Confusing error messages or silent failures
- Workaround hacks break with browser updates

**Warning Signs:**
- No user gesture requirement in web audio flow
- AudioContext created on page load
- No "tap to enable audio" state in UI design
- Testing only with autoplay policy disabled

**Prevention Strategy:**
- Never create AudioContext on page load
- Always require user interaction before first audio:
  - Show explicit "Enable Audio" button on first visit
  - Resume AudioContext in click/touch event handler
  - Store permission state in localStorage
- Handle AudioContext.state transitions (suspended → running)
- Provide clear UI feedback when audio is blocked
- Test with Chrome's autoplay policy enabled (Settings → Site Settings)

**Phase Mapping:**
- Phase 2: Include autoplay handling in web audio architecture
- Phase 4: UI design must include "enable audio" state
- Phase 5: Test with strict autoplay policies before user testing

---

### Pitfall 2.3: Audio Routing/Device Selection Nightmares

**What Goes Wrong:**
- Bluetooth headphones cause 100-300ms latency (unacceptable for real-time input)
- Users plug in MIDI keyboards, audio interfaces, or headphones mid-session
- iOS prefers last-connected device (might be AirPods instead of wired headphones)
- Android doesn't expose device latency info on many devices

**Warning Signs:**
- No audio device selection UI planned
- No latency compensation for different output devices
- Testing only with built-in speakers
- No handling for device connection/disconnection events

**Prevention Strategy:**
- Detect Bluetooth audio devices and show warning about latency
- Implement input latency compensation (measure round-trip, compensate in UI)
- iOS: Use AVAudioSession to detect route changes, prefer wired over Bluetooth for recording
- Android: Use AudioDeviceCallback for device changes, read PROPERTY_OUTPUT_FRAMES_PER_BUFFER
- Web: Use MediaDevices.enumerateDevices() and let users choose explicitly
- Allow manual latency adjustment slider for users to compensate

**Phase Mapping:**
- Phase 3: Basic device detection and route change handling
- Phase 4: Latency compensation and warnings for high-latency devices
- Phase 7+: Advanced features like manual latency calibration

---

## 3. Music Notation Complexity

### Pitfall 3.1: Underestimating Notation Rendering Complexity

**What Goes Wrong:**
- "We'll just render notes on a staff, how hard can it be?"
- Music notation has 400+ years of engraving rules (stem direction, beam grouping, spacing)
- Attempt to build from scratch takes 6-12 months instead of planned 4 weeks
- Output looks amateurish compared to professional tools (MuseScore, Finale, Dorico)

**Warning Signs:**
- Notation rendering estimated at <1 month
- Plan to build notation engine from scratch
- No music notation expert on team or consulted
- Designer hasn't studied professional sheet music layout rules

**Prevention Strategy:**
- Use existing notation library (don't reinvent):
  - VexFlow (web): mature, widely used
  - OpenSheetMusicDisplay: MusicXML rendering
  - MuseScore's libmscore: full-featured but heavyweight
- If building custom: hire music notation consultant for at least 2 weeks
- Study engraving rules: Elaine Gould's "Behind Bars", Ted Ross's "The Art of Music Engraving"
- Start with minimal notation subset (treble clef, quarter/half/whole notes, 4/4 time only)
- Plan iterative complexity: v1 simple notation → v2 add features over 6-12 months

**Phase Mapping:**
- Phase 1: Research notation libraries vs custom build (critical decision point)
- Phase 2: Define notation subset for MVP (resist feature creep)
- Phase 3-4: Integrate library or build minimal custom renderer
- Phase 6+: Iteratively add notation complexity based on user feedback

---

### Pitfall 3.2: Notation-to-Audio Playback Mismatch

**What Goes Wrong:**
- Sheet music shows one thing, playback sounds different
- Tempo, dynamics, articulations not represented consistently
- Triplets, grace notes, swing rhythm interpreted incorrectly
- Users lose trust in the app's musicality

**Warning Signs:**
- Notation and audio playback developed by separate teams without shared model
- No musical "score" data structure that both systems use
- Playback implemented before notation rendering
- No musician testing audio-to-notation accuracy

**Prevention Strategy:**
- Design canonical music data model FIRST (shared by notation, playback, MIDI export)
- Include timing, dynamics, articulation in data model from day one
- Implement bidirectional conversion: data model ↔ notation rendering ↔ audio playback
- Test with musician: "play this, does it match the sheet music?"
- Consider MusicXML as interchange format (even if not primary storage)
- Playback engine must respect: tempo changes, dynamics (pp-ff), articulation (staccato, legato)

**Phase Mapping:**
- Phase 2: Design music data model before implementing notation or playback
- Phase 4: Build notation renderer and playback from same data model
- Phase 5: Extensive musician testing for playback accuracy
- Phase 6: Refine based on real-world usage patterns

---

### Pitfall 3.3: Responsive Notation Layout on Small Screens

**What Goes Wrong:**
- Sheet music designed for landscape 8.5x11" paper
- Mobile screens are 5-7" portrait
- Zooming/panning sheet music is awkward
- Notation unreadable at phone scale, huge on desktop

**Warning Signs:**
- No mobile-specific notation layout planned
- Notation sizing is fixed, not responsive
- Testing only on desktop or tablet
- No consideration for portrait vs landscape modes

**Prevention Strategy:**
- Design mobile-first notation rendering:
  - Show 1-2 measures per screen on phone
  - Horizontal scrolling measure-by-measure
  - Larger note heads and spacing on small screens
- Desktop: Traditional multi-staff layout
- Tablet: Hybrid approach, 2-4 measures per line
- Implement zoom controls and snap-to-measure scrolling
- Consider alternative views: lead sheet (melody + chords) for mobile vs full score for desktop

**Phase Mapping:**
- Phase 2: Define responsive notation strategy in design phase
- Phase 4: Implement mobile-optimized notation layout
- Phase 5: Test on actual phones (not just simulator/emulator)
- Phase 6: Iterate based on user behavior analytics (zoom usage, scroll patterns)

---

## 4. MIDI Handling Edge Cases

### Pitfall 4.1: MIDI Timing Quantization Destroying Feel

**What Goes Wrong:**
- User plays with expressive timing (slightly ahead/behind beat)
- App quantizes everything to 16th-note grid
- Music sounds robotic, loses human feel
- Advanced users abandon app immediately

**Warning Signs:**
- No configurable quantization settings
- Always-on automatic quantization
- No way to preserve original timing
- Quantization implemented before recording/playback works

**Prevention Strategy:**
- Store original MIDI timing AND quantized version (dual representation)
- Make quantization optional and configurable:
  - Off / Light (32nd notes) / Medium (16th) / Heavy (8th)
  - Swing percentage for jazz/blues feel
- Show visual difference between original and quantized in UI
- Default to light quantization, let users tighten if desired
- Preserve velocity (note volume) variations from human playing

**Phase Mapping:**
- Phase 3: Design dual timing storage (original + quantized)
- Phase 4: Implement configurable quantization
- Phase 5: Musician testing with various quantization settings
- Phase 6+: Advanced features like groove templates, humanization

---

### Pitfall 4.2: MIDI File Import/Export Compatibility Hell

**What Goes Wrong:**
- MIDI standard has many optional features and interpretations
- Import MIDI from GarageBand, export to MuseScore, instruments wrong
- Tempo changes, time signature changes dropped
- Lyrics, program changes, sysex data lost
- Users complain "your app broke my MIDI file"

**Warning Signs:**
- MIDI parser built from scratch without reference implementations
- Only testing with MIDI files generated by your own app
- No preservation of unknown MIDI events
- No validation against professional tools (Ableton, Logic, MuseScore)

**Prevention Strategy:**
- Use established MIDI parsing library (don't roll your own):
  - Web: tonaljs/midi-file, midi-parser-js
  - iOS: AudioToolbox MusicSequence or third-party
  - Android: Use established Java MIDI libraries
- Preserve all MIDI events during import, even if not displayed:
  - Store unknown events in "passthrough" data
  - Re-export exactly what was imported for unhandled events
- Test import/export round-trip with files from:
  - GarageBand, Logic Pro (iOS ecosystem)
  - FL Studio, Ableton Live (DAWs)
  - MuseScore, Finale (notation software)
- Document supported vs unsupported MIDI features explicitly

**Phase Mapping:**
- Phase 1: Research MIDI libraries, define supported feature subset
- Phase 3: Implement MIDI import/export with established library
- Phase 5: Test compatibility with files from major music software
- Phase 6: Add support for more MIDI features based on user requests

---

### Pitfall 4.3: MIDI Velocity and CC Data Loss

**What Goes Wrong:**
- Import MIDI file with expressive velocity (volume per note)
- App stores only pitch and timing, not velocity
- Re-export sounds flat and lifeless
- Lose modulation wheel, sustain pedal, expression controller data

**Warning Signs:**
- Data model only stores pitch, duration, start time
- No velocity property in note representation
- No support for MIDI CC (Control Change) events
- Testing only with simple melody files, not expressive performances

**Prevention Strategy:**
- Include in note data model from day one:
  - Velocity (0-127, how hard note was struck)
  - MIDI channel (for multi-instrument files)
- Store MIDI CC events even if not visualized initially:
  - CC 1: Modulation wheel
  - CC 7: Volume
  - CC 10: Pan
  - CC 11: Expression
  - CC 64: Sustain pedal (critical for piano)
- Implement at least sustain pedal for MVP (most common)
- Plan UI for editing velocity (often shown as color intensity or stem height)

**Phase Mapping:**
- Phase 2: Include velocity and CC in data model design
- Phase 4: Store and preserve velocity/CC on import/export
- Phase 5: Basic velocity visualization
- Phase 6+: CC editing UI, more controller support

---

## 5. Audio Transcription (Humming to Notes)

### Pitfall 5.1: Overpromising Transcription Accuracy

**What Goes Wrong:**
- Marketing says "hum any melody, perfect transcription"
- Reality: 60-70% accuracy even with state-of-the-art ML
- Users frustrated by constant corrections needed
- App feels "broken" when transcription fails frequently

**Warning Signs:**
- No accuracy benchmarks defined before promising feature
- Marketing claims without technical validation
- No Plan B for when transcription fails
- Estimating >90% accuracy without ML expertise

**Prevention Strategy:**
- Set realistic expectations:
  - "Convert humming to notes as a starting point"
  - "AI-assisted transcription (refine as needed)"
  - NOT "perfect transcription"
- Design UI for easy correction:
  - Show confidence scores per note
  - Quick tap to adjust pitch
  - Batch operations (select multiple notes, shift octave)
- Provide alternative input methods:
  - Piano keyboard UI
  - MIDI keyboard input
  - Manual note entry
- Test with non-musicians (target audience), not just singers
- Measure and display accuracy metrics internally before launch

**Phase Mapping:**
- Phase 1: Research realistic transcription accuracy expectations
- Phase 2: Design correction UI as first-class feature, not afterthought
- Phase 4: Build transcription with emphasis on correction workflow
- Phase 5: Extensive testing with target users (beginners, not experts)
- Phase 6: Iterate on correction UI based on usage patterns

---

### Pitfall 5.2: Transcription Model Size vs Mobile Constraints

**What Goes Wrong:**
- State-of-the-art pitch detection models are 50-500MB
- iOS/Android apps bloat to massive download sizes
- Web app takes 30+ seconds to load model
- Older phones run out of memory or overheat during transcription

**Warning Signs:**
- No model size budgeted in technical specs
- Planning to use full-size research model without optimization
- No consideration for on-device vs cloud processing
- Testing only on flagship devices with 8GB RAM

**Prevention Strategy:**
- Define model size budget EARLY:
  - Web: <10MB model for fast loading
  - Mobile: <25MB to avoid bloated app download
- Options for optimization:
  - Quantize model (float32 → int8, 75% size reduction, minimal accuracy loss)
  - Use smaller architecture (MobileNet-style)
  - Cloud processing for complex transcription (simpler model on-device)
- Hybrid approach:
  - Real-time pitch detection on-device (small model)
  - Detailed transcription in cloud (large model)
- Test on mid-range devices from 2-3 years ago (not latest iPhone)

**Phase Mapping:**
- Phase 1: Research model size vs accuracy tradeoffs
- Phase 2: Decide on-device vs cloud strategy
- Phase 3: Implement and benchmark on target devices
- Phase 4: Optimize model size before adding to production app
- Phase 6: Monitor performance metrics (crash rates, memory usage)

---

### Pitfall 5.3: Background Noise Ruining Transcription

**What Goes Wrong:**
- Transcription works perfectly in quiet studio
- Real-world: coffee shops, traffic, background music, other people talking
- Pitch detection picks up background sounds as notes
- Users get frustrated with unusable results

**Warning Signs:**
- Testing only in quiet environments
- No noise filtering or voice isolation
- No UI to indicate poor audio quality
- Assuming phone microphone is good enough for pitch detection

**Prevention Strategy:**
- Implement audio preprocessing:
  - Noise gate (ignore audio below threshold)
  - High-pass filter (remove rumble below 80Hz)
  - Voice isolation if possible (iOS: AVAudioSession.Mode.voiceChat, Web: noise suppression)
- Provide real-time feedback:
  - Show input level meter
  - Warning if background noise detected
  - "Transcription quality: Good/Fair/Poor" indicator
- Allow retry/re-record sections easily
- Consider requiring headphones with mic for better isolation
- Test in noisy environments: cafe, street, room with TV on

**Phase Mapping:**
- Phase 3: Implement basic noise filtering before transcription
- Phase 4: Add audio quality feedback UI
- Phase 5: Test in realistic noisy environments
- Phase 6: Improve preprocessing based on failure patterns
- Phase 7+: Advanced features like noise profile learning

---

### Pitfall 5.4: Rhythm Transcription Is Even Harder Than Pitch

**What Goes Wrong:**
- Pitch detection (humming → notes) is hard
- Rhythm detection (when did each note start/end) is MUCH harder
- People hum with inconsistent tempo, rushed or dragged notes
- Attempt to transcribe rhythm fails spectacularly, project delayed months

**Warning Signs:**
- Plan to transcribe both pitch AND rhythm from humming in MVP
- No consideration for tempo/timing inconsistency in human singing
- Estimating rhythm transcription at same difficulty as pitch
- No music information retrieval (MIR) expertise on team

**Prevention Strategy:**
- MVP: Transcribe PITCH ONLY, not rhythm
  - Assume fixed note duration (all quarter notes)
  - Let users edit note lengths manually
  - Or use quantized recording (metronome/click track, snap to grid)
- Phase 2: Add rhythm transcription only after pitch works well
  - Require metronome/click track for rhythm detection
  - Or use tap tempo (user taps rhythm separately from humming pitch)
- Set expectations: "Hum the melody, we'll detect the notes (you choose the rhythm)"
- Alternative: Visual rhythm input (tap pads like a drum machine)

**Phase Mapping:**
- Phase 1: Research and decide to defer rhythm transcription
- Phase 4: Pitch-only transcription for MVP
- Phase 5: Test and refine pitch transcription
- Phase 7+: Add rhythm transcription only if pitch works well and users request it

---

## 6. Freemium Limits That Frustrate vs Convert

### Pitfall 6.1: Limits That Punish Creation Mid-Flow

**What Goes Wrong:**
- Free tier: "3 compositions per month"
- User gets inspired, creates 3 songs in one weekend
- Blocked from creating more when momentum is highest
- User leaves frustrated, never returns, never converts

**Warning Signs:**
- Limits based on compositions, projects, or creations (arbitrary numbers)
- Hard stops mid-workflow ("Upgrade to continue")
- No consideration for usage patterns (bursty vs steady)
- Limits designed by business team without user research

**Prevention Strategy:**
- Limit features, not creativity:
  - Free: Unlimited compositions, limited to 8 bars per song
  - Free: Unlimited songs, export to MIDI only (not MP3)
  - Free: No composition limits, but max 2 instruments
- Upgrade unlocks capabilities, not quantity:
  - Pro: Unlimited length, all instruments, audio export, advanced notation
- Never block mid-creation:
  - Let them finish the session
  - Show upgrade prompt on next launch, not interrupting flow
- Test with beta users: "Where would you upgrade?" not "What can we restrict?"

**Phase Mapping:**
- Phase 2: Design freemium model with user psychology in mind
- Phase 5: A/B test different limit strategies with beta users
- Phase 6: Monitor conversion and frustration metrics (rage clicks, abandonment)
- Phase 7+: Iterate limits based on data, not assumptions

---

### Pitfall 6.2: Export Restrictions That Kill Word-of-Mouth

**What Goes Wrong:**
- Free tier can't export or share compositions
- Users can't share their creations on social media
- No viral growth, limited organic discovery
- "Download MP3" requires payment, kills enthusiasm

**Warning Signs:**
- No export or sharing in free tier
- All sharing locked behind paywall
- No consideration for virality in freemium model
- Focus only on conversion, not growth

**Prevention Strategy:**
- Free tier MUST allow sharing:
  - Export to MIDI (free)
  - Share link to in-app playback (free)
  - Export to MP3 with watermark/credit (free)
  - Upgrade removes watermark, adds formats (WAV, stems)
- Sharing encourages growth:
  - "Created with [AppName]" on shared compositions
  - Social sharing built into free tier
  - Public gallery of free-tier compositions
- Upgrade for professional use:
  - Commercial use requires Pro
  - No watermark for paid users
  - High-quality export formats (WAV, FLAC)

**Phase Mapping:**
- Phase 2: Design sharing as core free feature
- Phase 4: Implement sharing and export in free tier
- Phase 6: Add analytics to track shares and viral coefficient
- Phase 7+: Optimize based on sharing patterns

---

### Pitfall 6.3: Feature Gates That Hide Core Value

**What Goes Wrong:**
- App's unique feature (e.g., humming transcription) locked behind paywall
- Free users can't experience what makes app special
- Users download, see generic features, delete without discovering value
- Acquisition cost wasted on users who never see the "aha moment"

**Warning Signs:**
- Core differentiation is paid-only
- Free tier is "trial" with time limit, not true freemium
- Unique features not discoverable in free experience
- High install-to-delete rate without engagement

**Prevention Strategy:**
- Free tier MUST include core unique value:
  - Humming transcription: 5-10 uses per day (free), unlimited (paid)
  - Advanced notation: View-only (free), edit and export (paid)
  - AI suggestions: First 3 per song (free), unlimited (paid)
- Make "aha moment" accessible immediately:
  - Onboarding showcases unique feature
  - No paywall before first successful creation
- Upgrade for power users:
  - Unlimited usage
  - Advanced features
  - Professional export
- Track: "% of free users experiencing core feature" as key metric

**Phase Mapping:**
- Phase 2: Define "aha moment" and ensure it's in free tier
- Phase 4: Implement core feature with generous free limits
- Phase 5: Measure time-to-aha-moment for new users
- Phase 6: Optimize onboarding to maximize feature discovery
- Phase 7+: Adjust limits based on conversion data

---

## 7. Cross-Platform Parity Mistakes

### Pitfall 7.1: Fragmented Feature Sets Across Platforms

**What Goes Wrong:**
- iOS version has feature X
- Web version has feature Y
- Android missing both, "coming soon" for 6+ months
- Users expect parity, switch platforms and get confused
- Support burden multiplied, reviews complain about missing features

**Warning Signs:**
- Plan to launch platforms sequentially with different features
- No cross-platform feature parity roadmap
- Platform-specific features not clearly documented
- Different teams own different platforms without coordination

**Prevention Strategy:**
- Define MVP feature set for ALL platforms BEFORE building:
  - Core features: Must be on all platforms for v1.0
  - Platform-specific: Clearly labeled (e.g., "iOS only: Apple Pencil support")
  - Future: Roadmap for parity
- Launch with parity or don't launch:
  - Better to delay Android launch than ship with 50% features
  - Or clearly market as "iOS first, Android beta"
- Cross-platform team coordination:
  - Weekly syncs on feature development
  - Shared backlog, not separate per platform
  - Feature flags to control rollout per platform
- Communicate clearly: "Feature X available on iOS, coming to Android in [month]"

**Phase Mapping:**
- Phase 2: Define cross-platform feature matrix
- Phase 3-5: Build core features on all platforms before platform-specific work
- Phase 6: Launch with parity or clear communication about differences
- Phase 7+: Backfill missing features to reach full parity

---

### Pitfall 7.2: Data Sync Conflicts and Lost Work

**What Goes Wrong:**
- User creates song on iPhone
- Edits on web
- Opens iPhone again, old version overwrites new changes
- Work lost, user rage-quits

**Warning Signs:**
- Last-write-wins sync strategy without conflict detection
- No offline support plan
- Sync designed as afterthought, not core architecture
- No testing with multiple devices editing same composition

**Prevention Strategy:**
- Design sync strategy from day one:
  - Option 1: Operational Transform (OT) or CRDT for real-time collaboration
  - Option 2: Versioning with conflict detection (show both versions, let user choose)
  - Option 3: Lock-based editing (edit on one device at a time)
- Never silently overwrite:
  - Detect conflicts, show UI to resolve
  - Auto-save all versions, allow recovery
- Offline-first architecture:
  - Local-first, sync in background
  - Queue changes, sync when online
- Test scenarios:
  - Edit on device A, go offline, edit on device B, come online
  - Edit same composition on two devices simultaneously
  - Delete on one device while editing on another

**Phase Mapping:**
- Phase 2: Design sync architecture (critical early decision)
- Phase 3: Implement local-first storage on all platforms
- Phase 4: Build sync service with conflict detection
- Phase 5: Extensive multi-device testing before user launch
- Phase 6: Monitor sync errors and conflicts in production

---

## 8. Performance and Scale Pitfalls

### Pitfall 8.1: Audio Asset Loading Kills Startup Time

**What Goes Wrong:**
- App bundles 50MB of instrument samples for "realistic playback"
- First launch takes 30-60 seconds to load samples
- Users think app is frozen, force-quit and delete
- 1-star reviews: "App doesn't even open"

**Warning Signs:**
- Large audio assets bundled with app
- No lazy loading strategy
- All instruments loaded at startup
- Testing only on fast WiFi, not on cellular or slow connections

**Prevention Strategy:**
- Ship with minimal assets:
  - Include 1-2 basic instruments in app bundle (piano, synth)
  - Download additional instruments on-demand
- Lazy loading:
  - Load instruments only when used
  - Show progress indicator during download
  - Cache downloaded instruments for offline use
- Asset optimization:
  - Use compressed formats (Opus, AAC) not WAV
  - Lower sample rate for mobile (24kHz sufficient for previews)
  - Streaming for longer samples (not fully loaded into memory)
- Startup time budget: <3 seconds to interactive, <10 seconds to fully loaded

**Phase Mapping:**
- Phase 2: Define asset loading strategy in architecture
- Phase 3: Implement lazy loading from day one
- Phase 4: Optimize asset sizes before adding to app
- Phase 5: Test on slow networks and low-end devices
- Phase 6: Monitor startup time metrics in production

---

### Pitfall 8.2: Notation Rendering Lags on Complex Scores

**What Goes Wrong:**
- Simple melodies render fine
- User creates 8-bar composition with chords, app becomes sluggish
- 32-bar orchestral piece crashes the app
- Performance testing only with simple examples

**Warning Signs:**
- Notation re-rendered on every frame
- No virtualization for long scores
- SVG rendering without optimization
- Performance testing only with 4-8 bar examples

**Prevention Strategy:**
- Optimize rendering:
  - Render notation to static image/canvas, not live SVG nodes
  - Virtualization: Only render visible measures
  - Debounce re-rendering during editing
  - Use web workers / background threads for layout calculation
- Performance budgets:
  - 60fps scrolling for scores up to 64 bars
  - <1 second render time for 16-bar score
- Test with realistic complexity:
  - 32-bar piano score
  - 64-bar with multiple instruments
  - Stress test with 200+ bars
- Progressive rendering: Show partial score while rendering rest

**Phase Mapping:**
- Phase 3: Implement virtualization from start, not retrofitted
- Phase 4: Performance testing with complex scores
- Phase 5: Optimize rendering based on profiling
- Phase 6: Monitor performance metrics per device type in production

---

## 9. Music Theory Edge Cases

### Pitfall 9.1: Enharmonic Equivalent Confusion (C# vs Db)

**What Goes Wrong:**
- User plays C# (C sharp)
- App displays Db (D flat) — same pitch, different notation
- In key of D major, C# is correct, Db is wrong (confusing)
- Users learning music theory get frustrated

**Warning Signs:**
- Pitch stored as MIDI note number only (no enharmonic context)
- No key signature awareness
- Random choice between C#/Db, F#/Gb, etc.
- Music theory not considered in data model

**Prevention Strategy:**
- Store enharmonic context:
  - MIDI pitch + accidental preference
  - Key signature awareness (app should know song is in D major)
- Intelligent spelling algorithm:
  - In D major, sharp notes (C#) not flat notes (Db)
  - Follow music theory rules for notation
- Allow manual override:
  - User can change C# to Db if needed (e.g., modulation)
- Consult music theory expert or use established algorithm (MusicXML handles this well)

**Phase Mapping:**
- Phase 2: Include enharmonic handling in data model design
- Phase 4: Implement intelligent pitch spelling based on key signature
- Phase 5: Test with musicians who notice incorrect spelling
- Phase 6+: Refine based on edge cases (modulations, chromatic passages)

---

### Pitfall 9.2: Time Signature Changes and Compound Meters

**What Goes Wrong:**
- App assumes all music is 4/4 time
- User wants to create waltz (3/4), jazz (7/8), or changing meters
- No support for compound time signatures
- App marketed to "everyone" but only works for basic pop music

**Warning Signs:**
- Data model assumes 4/4 time
- No UI for time signature selection
- Measure bar lines always 4 beats apart
- Testing only with 4/4 examples

**Prevention Strategy:**
- Support basic time signatures in MVP:
  - 4/4 (most common), 3/4 (waltz), 2/4, 6/8 (compound meter)
- Include time signature in data model:
  - Per-measure time signature (allows changes mid-song)
  - Numerator and denominator stored separately
- UI for selecting time signature:
  - Dropdown or picker in composition settings
  - Allow changes mid-composition (advanced feature)
- Test with various meters:
  - 3/4 waltz, 6/8 compound, 5/4 odd meter, 7/8 complex meter

**Phase Mapping:**
- Phase 2: Include time signature flexibility in data model
- Phase 4: Implement 4/4, 3/4, 6/8 support for MVP
- Phase 5: Test with musicians who use various time signatures
- Phase 6+: Add more time signatures and mid-song changes

---

## 10. Summary: Top 5 Most Critical Pitfalls

Based on potential impact and frequency of failure:

1. **Treating Audio Latency as Post-Launch Optimization** (Section 1.1)
   - Impact: Catastrophic — unusable app for real-time music creation
   - Prevention: Define latency budget in Phase 1, build architecture around it

2. **Underestimating Notation Rendering Complexity** (Section 3.1)
   - Impact: High — months of delay, poor user experience
   - Prevention: Use existing library, or hire expert and plan 6-12 months

3. **Overpromising Transcription Accuracy** (Section 5.1)
   - Impact: High — user frustration, negative reviews
   - Prevention: Set realistic expectations, design for correction workflow

4. **MIDI File Compatibility Hell** (Section 4.2)
   - Impact: Medium-High — users can't integrate with other tools
   - Prevention: Use established libraries, extensive testing with other software

5. **Freemium Limits That Punish Creation** (Section 6.1)
   - Impact: High — prevents growth and conversion
   - Prevention: Limit features not creativity, never block mid-flow

---

## Research Methodology

This research synthesizes:
- Audio engineering best practices for real-time music applications
- Cross-platform mobile development patterns and pitfalls
- Music information retrieval (MIR) and transcription research
- Freemium product design principles
- Music notation engraving standards and digital rendering challenges

Each pitfall includes:
- What goes wrong (concrete failure mode)
- Warning signs (early detection)
- Prevention strategy (actionable steps)
- Phase mapping (when to address in development lifecycle)

This document should be referenced during:
- Phase planning (which pitfalls does this phase address?)
- Architecture reviews (have we prevented critical mistakes?)
- User testing preparation (test scenarios that expose common pitfalls)
- Post-mortems (which pitfall did we miss?)
