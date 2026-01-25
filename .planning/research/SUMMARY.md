# Project Research Summary

**Project:** Cross-Platform Music Composition App
**Domain:** Music composition software (SaaS, freemium)
**Researched:** 2026-01-25
**Confidence:** HIGH

## Executive Summary

This is a cross-platform music composition application targeting non-musicians, hobbyists, and professionals through a freemium business model. The product combines traditional music notation software with innovative input methods (humming/tapping transcription) and AI-assisted composition features. Expert builders in this space use React Native for cross-platform reach, Web Audio API/Tone.js for browser audio, and VexFlow for notation rendering—this represents the most mature ecosystem with the best balance of performance and development velocity.

The recommended approach is a **layered monorepo architecture** with shared TypeScript core logic, platform-specific audio adapters, and cloud backend for sync and AI features. Start with foundation (data model, notation, playback) before attempting differentiation features (humming transcription, AI composition). The critical success factor is treating audio latency as a first-class architectural requirement from day one—many music apps fail by deferring audio performance to post-launch optimization.

Key risks center on **audio transcription accuracy** (humming-to-notes is challenging, requires correction-first UX design), **cross-platform audio latency differences** (Web/iOS/Android have fundamentally different audio APIs), and **notation rendering complexity** (400+ years of engraving rules, use VexFlow rather than building from scratch). Mitigate by setting realistic expectations for transcription (70% accuracy is good, design for correction workflow), budgeting for platform-specific audio optimizations, and using established notation libraries.

## Key Findings

### Recommended Stack

The most successful cross-platform music apps use **React Native + Expo** for cross-platform UI, **Web Audio API + Tone.js** for browser playback, and **native audio engines** (AVAudioEngine on iOS, Oboe on Android) for low-latency performance. This stack provides the best balance of code sharing (60-70%), audio performance, and development velocity. VexFlow is the industry standard for music notation rendering, used by Flat.io, MuseScore web, and Noteflight.

**Core technologies:**
- **React Native 0.73+ with Expo SDK 50+**: Cross-platform framework — enables single codebase for iOS, Android, web with strong audio library ecosystem and hot reload development experience
- **VexFlow 4.x**: Music notation rendering — industry standard used by professional notation apps, handles complex notation and engraving rules
- **Web Audio API + Tone.js 14.x**: Browser audio playback — standard for web audio processing with low latency and synthesis capabilities
- **@tonaljs/tonal + midi-writer-js**: MIDI/music theory — comprehensive music theory library for note manipulation, scale detection, and MIDI file generation
- **Node.js 20 LTS + PostgreSQL 16**: Backend stack — JavaScript full-stack consistency, robust relational database for composition storage with JSONB flexibility
- **Supabase Auth + Firebase Storage**: Auth and assets — handles authentication/JWT tokens out-of-box, CDN-backed storage for SoundFont samples and exported audio

**Critical version requirements:**
- React Native 0.73+ (modern architecture)
- Expo SDK 50+ (latest audio capabilities)
- Tone.js 14.x (stable Web Audio abstraction)
- Node.js 20 LTS (current long-term support)

### Expected Features

Music composition software spans professional notation tools (Finale, Sibelius) to consumer apps (Flat.io, Noteflight). For a freemium cross-platform app, table stakes are comprehensive but differentiation comes from input methods and AI features.

**Must have (table stakes):**
- **Core notation editing**: Note/rest input, accidentals, clefs, time/key signatures, basic articulations and dynamics — users expect feature parity with free tools like MuseScore
- **Playback with instrument sounds**: Real-time playback, tempo control, metronome, basic instrument library (piano, strings, brass, percussion) — without this users can't hear their compositions
- **Cloud sync and file management**: Auto-save, version history, cross-device sync — users expect cloud-first workflow like Google Docs
- **Audio export**: MP3/WAV export at minimum in free tier — users need to share their creations for viral growth
- **Touch-optimized mobile UI**: Pinch-to-zoom, virtual keyboard input, responsive layout — cross-platform means mobile must work well, not just "technically functional"
- **Freemium limits**: 2 instruments free (piano + guitar), unlimited instruments paid; composition limits that encourage conversion without blocking creativity mid-flow

**Should have (competitive differentiators):**
- **Humming/tapping to notation**: Record audio, pitch detection, quantization to notes — PRIMARY DIFFERENTIATOR, no major competitor offers this comprehensively (ScoreCloud exists but limited adoption)
- **AI-assisted composition**: Auto-harmonization, chord suggestions, melody completion — emerging category where early leaders will dominate, justifies premium pricing
- **Real-time collaboration**: Google Docs-style simultaneous editing with live cursors and commenting — few notation apps do this well, "Google Docs for music" positioning
- **High-quality playback**: Professional instrument samples, dynamics interpretation, humanization — most free apps have poor playback, opportunity to differentiate
- **Learning/education features**: Interactive tutorials, guided exercises, music theory hints — aligns with "accessible to everyone" mission

**Defer (v2+):**
- **Advanced engraving/publishing features**: Pixel-perfect layout, custom fonts, publishing workflows — niche professional need, focus on "good enough" for 95% of users
- **DAW-level audio production**: Multi-track recording, VST plugins, full mixer — out of scope, different product category (GarageBand/Logic)
- **Social network features**: User profiles, followers, discovery feed — scope creep, can add basic sharing without building social network
- **Video sync/film scoring**: Niche feature for film composers, not relevant to target users
- **Extensive plugin ecosystem**: Premature complexity, wait until core product is solid

### Architecture Approach

The recommended architecture is a **layered monorepo** with shared core logic (TypeScript music data model, notation engine, MIDI processing), platform-specific adapters (audio, storage, rendering), and cloud backend for sync and AI services. The music data model is the foundation—everything reads from or writes to this immutable structure, enabling undo/redo, collaboration, and consistent playback/notation rendering.

**Major components:**
1. **Music Data Model (TypeScript)**: Canonical representation of compositions with immutable operations, normalized IDs for sync, beat-based timing (tempo-independent), and enharmonic context (C# vs Db) — foundation for all other components
2. **Notation Engine (VexFlow)**: Renders music data to visual sheet music, handles layout calculation and staff rendering — reads data model, outputs visual representation without modifying data
3. **Audio Engine (Platform-Specific)**: Converts music data to MIDI events, schedules playback, synthesizes audio via Web Audio API (web), AVAudioEngine (iOS), or Oboe (Android) — platform adapters abstract API differences
4. **Audio Transcription Service**: Captures microphone input, detects pitch, quantizes to musical grid, generates music data — processing split between on-device (real-time feedback) and cloud (complex transcription/rhythm analysis)
5. **State Management (Zustand/Redux)**: Manages app state with undo/redo history, playback state, selection state, and UI state — immutable updates enable collaboration and local-first architecture
6. **Backend Services (Node.js/PostgreSQL)**: Handles auth (Supabase), composition storage/versioning, AI services (transcription, harmonization), and asset storage (S3/Firebase for SoundFonts and exported audio)

**Build order priorities:**
Phase 1 (Foundation): Music data model → State management → Basic notation rendering
Phase 2 (Playback): MIDI generation → Audio engine (web first) → Playback cursor
Phase 3 (Platform): React Native monorepo → Platform audio adapters → Touch input
Phase 4 (Backend): API + database → Composition storage → Client sync
Phase 5 (Creative Input): Audio capture → Pitch detection → Transcription UI
Phase 6 (Polish): Freemium limits → Export features → Instrument library

### Critical Pitfalls

Music composition apps face unique challenges at the intersection of audio engineering, real-time performance, and complex domain modeling. The most catastrophic failures happen when teams underestimate platform audio differences or treat latency as post-launch optimization.

1. **Treating audio latency as post-launch optimization** — Teams build architecture without low-latency audio as foundational requirement, then discover expensive/impossible architectural changes needed. **Prevention**: Define latency budget in Phase 1 (<50ms minimum, <20ms professional), choose audio engine before architecture phase, test on oldest supported devices, budget for platform-specific optimizations.

2. **Underestimating notation rendering complexity** — "Just render notes on a staff" turns into 6-12 months instead of 4 weeks due to 400+ years of engraving rules (stem direction, beam grouping, spacing). **Prevention**: Use VexFlow (don't build from scratch), hire music notation consultant if custom building, start with minimal notation subset (treble clef, basic notes, 4/4 only), plan iterative complexity over 6-12 months.

3. **Overpromising transcription accuracy** — Marketing claims "perfect transcription" but reality is 60-70% accuracy even with state-of-the-art ML, users frustrated by constant corrections. **Prevention**: Set realistic expectations ("AI-assisted starting point"), design correction UI as first-class feature with confidence scores and quick adjustments, provide alternative input methods (virtual piano, MIDI keyboard), test with non-musicians (target audience).

4. **Assuming "cross-platform" means "same audio stack"** — Web Audio API, iOS AVAudioEngine, and Android Oboe are fundamentally different; audio primitives don't match across platforms. **Prevention**: Design audio abstraction layer first, plan for 40-60% platform-specific audio code, each platform needs specialist or learning time, consider existing frameworks (JUCE, FMOD) vs building from scratch.

5. **Freemium limits that punish creation mid-flow** — User creates 3 songs in one weekend, hits "3 compositions per month" limit when momentum is highest, leaves frustrated. **Prevention**: Limit features not creativity (unlimited compositions but 8 bars max, or 2 instruments max), upgrade unlocks capabilities not quantity, never block mid-creation (show upgrade prompt next launch), test with beta users.

**Additional high-impact pitfalls:**
- **Platform audio interruptions ignored**: iOS phone calls, Android audio focus, web tab switching breaks audio session → implement interruption handlers and auto-save from day one
- **MIDI compatibility hell**: Import/export breaks across tools → use established libraries, preserve all MIDI events, test round-trips with GarageBand/Logic/MuseScore/Ableton
- **Data sync conflicts losing work**: Last-write-wins overwrites edits → design sync strategy from day one (CRDT/OT or versioning with conflict detection), never silently overwrite, test multi-device scenarios
- **Asset loading kills startup time**: 50MB of instrument samples makes first launch 30-60 seconds → ship minimal assets, lazy load instruments on-demand, startup budget <3 seconds interactive

## Implications for Roadmap

Based on research, suggested phase structure follows architectural dependencies: foundation before features, web before mobile optimization, core differentiators before advanced capabilities.

### Phase 1: Foundation & Core Notation
**Rationale:** Music data model is the foundation for all other components—notation, playback, export, sync all depend on this. VexFlow integration and basic editing must work before adding complexity.

**Delivers:**
- TypeScript music data model with immutable operations and undo/redo
- State management setup (Zustand)
- VexFlow integration rendering static compositions
- Basic note input (mouse/touch, pitch selection, duration)
- Simple 4/4 time signature, treble clef only

**Addresses:**
- Core notation editing (table stakes from FEATURES.md)
- Foundation for notation-to-audio consistency (prevents Pitfall 3.2)

**Avoids:**
- Notation rendering complexity (Pitfall 3.1) by using VexFlow library
- Builds data model foundation preventing notation-playback mismatch later

**Research flag:** Standard patterns (well-documented, skip phase research)

---

### Phase 2: Audio Playback
**Rationale:** Users need to hear what they've created—playback is table stakes. Web Audio API is fastest path to working prototype, mobile audio adapters come later.

**Delivers:**
- MIDI event generation from data model
- Web Audio API + Tone.js integration
- Basic SoundFont playback (piano instrument)
- Play/pause/stop controls with tempo adjustment
- Visual cursor synced to playback position

**Addresses:**
- Playback (table stakes from FEATURES.md)
- Audio engine architecture (ARCHITECTURE.md component #3)

**Avoids:**
- Audio latency as afterthought (Pitfall 1.1) by defining latency budget now
- Web Audio autoplay policies (Pitfall 2.2) by implementing user gesture requirement

**Uses:**
- Tone.js 14.x, soundfont-player (STACK.md)

**Research flag:** Standard patterns for web audio, but mobile audio adapters in Phase 3 may need deeper research

---

### Phase 3: Cross-Platform Foundation
**Rationale:** React Native setup enables code sharing across web/iOS/Android. Platform audio adapters must be built before mobile-specific features to avoid architectural rework.

**Delivers:**
- Monorepo structure (web + mobile apps, shared packages)
- React Native + Expo configuration
- Platform audio adapters (iOS AVAudioEngine, Android Oboe/ExoPlayer)
- Touch input handling (pinch-to-zoom, pan, virtual keyboard)
- Responsive notation layout (mobile vs desktop)

**Addresses:**
- Mobile/touch experience (table stakes from FEATURES.md)
- Platform adapters (ARCHITECTURE.md component)

**Avoids:**
- Assuming same audio stack (Pitfall 2.1) by building abstraction layer
- Responsive notation on small screens (Pitfall 3.3) by mobile-first design
- Buffer size mismatch (Pitfall 1.3) by implementing adaptive buffering

**Uses:**
- React Native 0.73+, Expo SDK 50+ (STACK.md)

**Research flag:** Mobile audio adapters HIGH COMPLEXITY—may need deeper research on iOS/Android native audio integration during phase planning

---

### Phase 4: Backend & Cloud Sync
**Rationale:** Cloud storage enables cross-device sync and freemium tier tracking. Needed before transcription features which require cloud AI processing.

**Delivers:**
- Node.js + Express/Fastify API
- PostgreSQL database with Prisma ORM
- Supabase Auth integration (JWT, social login)
- Composition CRUD and versioning
- Client auto-save and sync
- Firebase Storage setup for audio assets

**Addresses:**
- File management with cloud sync (table stakes from FEATURES.md)
- Backend services (ARCHITECTURE.md component #6)

**Avoids:**
- Data sync conflicts (Pitfall from Section 7.2) by implementing versioning and conflict detection from start
- Silent overwrites by showing conflict resolution UI

**Uses:**
- Node.js 20 LTS, PostgreSQL 16, Supabase Auth, Firebase Storage (STACK.md)

**Research flag:** Standard patterns (well-documented SaaS backend, skip phase research)

---

### Phase 5: Creative Input (Humming Transcription)
**Rationale:** PRIMARY DIFFERENTIATOR that justifies market entry. Depends on backend for cloud ML processing. High risk, needs extensive testing before launch.

**Delivers:**
- Cross-platform mic access (getUserMedia web, AVAudioEngine iOS, AudioRecord Android)
- Audio preprocessing pipeline (noise gate, high-pass filter)
- Pitch detection integration (Pitchy for MVP)
- Real-time pitch feedback UI (visual tuner)
- Cloud AI service for complex transcription
- Review/correction workflow with confidence scores
- Pitch-only transcription (defer rhythm to later phase)

**Addresses:**
- Humming/tapping to notation (PRIMARY DIFFERENTIATOR from FEATURES.md)
- Audio transcription service (ARCHITECTURE.md component #4)

**Avoids:**
- Overpromising accuracy (Pitfall 5.1) by setting realistic expectations and correction-first UX
- Transcription model size bloat (Pitfall 5.2) by using lightweight on-device model + cloud for complex processing
- Background noise issues (Pitfall 5.3) by implementing preprocessing and audio quality feedback
- Rhythm transcription complexity (Pitfall 5.4) by deferring rhythm, focusing on pitch only for MVP

**Uses:**
- Pitchy for pitch detection, potential @magenta/music for advanced ML (STACK.md)

**Research flag:** NEEDS DEEPER RESEARCH—pitch detection accuracy, ML model selection/optimization, preprocessing techniques are complex domain

---

### Phase 6: Freemium & Export
**Rationale:** Launch-ready requires freemium enforcement, export formats, and expanded instrument library. Validation of business model assumptions.

**Delivers:**
- Usage tracking and limit enforcement (3 scores, 2 instruments for free tier)
- Payment integration (Stripe)
- Audio export (MP3/WAV with optional watermark)
- MIDI export
- PDF export (VexFlow → SVG → PDF)
- Expanded instrument library (25-30 instruments)
- Lazy loading for SoundFont samples

**Addresses:**
- Export formats (table stakes from FEATURES.md)
- Instrument library expansion (table stakes from FEATURES.md)
- Freemium tier boundaries (FEATURES.md recommendations)

**Avoids:**
- Limits that punish creativity (Pitfall 6.1) by limiting features not compositions
- Export restrictions killing word-of-mouth (Pitfall 6.2) by allowing audio export with watermark in free tier
- Hiding core value (Pitfall 6.3) by keeping humming transcription in free tier with usage limits
- Asset loading killing startup (Pitfall 8.1) by lazy loading instruments on-demand

**Uses:**
- jsPDF, @react-pdf/renderer (STACK.md)

**Research flag:** Standard patterns (Stripe integration well-documented, skip phase research)

---

### Phase 7+: Advanced Features
**Rationale:** Post-MVP differentiation and retention features. Only build after validating product-market fit with Phases 1-6.

**Potential features:**
- AI composition assistant (auto-harmonization, chord suggestions)
- Real-time collaboration (CRDT/OT sync)
- Learning/education features
- Advanced playback (high-quality samples, mixer, humanization)
- Rhythm transcription (tapping input)
- Additional time signatures and notation complexity
- Social sharing and public galleries

**Deferred to validate MVP first**

---

### Phase Ordering Rationale

**Dependencies drive sequence:**
- Data model must exist before notation/playback/export (Phase 1 foundation)
- Playback needs data model (Phase 2 after Phase 1)
- Mobile audio needs web audio working as reference (Phase 3 after Phase 2)
- Transcription needs backend for cloud AI (Phase 5 after Phase 4)
- Export and freemium need full feature set (Phase 6 after Phase 5)

**Risk mitigation through phasing:**
- Audio latency addressed in Phase 2 (not deferred)
- Platform differences tackled in Phase 3 before deep mobile features
- Transcription (highest UX risk) comes after stable foundation
- Freemium limits validated with beta users before public launch

**Architecture patterns inform grouping:**
- Phase 1-2 complete core music engine before platform-specific work
- Phase 3 builds platform adapters as architectural layer
- Phase 4 separates backend concerns from client logic
- Phase 5-6 layer differentiating features on stable foundation

### Research Flags

**Phases likely needing deeper research during planning:**

- **Phase 3 (Platform Audio):** Complex integration with iOS AVAudioEngine and Android Oboe—native module development, latency optimization, buffer management needs platform-specific expertise
- **Phase 5 (Transcription):** Pitch detection accuracy, ML model selection/optimization, audio preprocessing techniques, cloud ML service architecture are specialized domains with rapidly evolving landscape

**Phases with standard patterns (skip research-phase):**

- **Phase 1 (Foundation):** Music data modeling and state management well-documented patterns
- **Phase 2 (Web Audio):** Web Audio API + Tone.js have comprehensive documentation and examples
- **Phase 4 (Backend):** Node.js + PostgreSQL + Supabase standard SaaS stack
- **Phase 6 (Export & Freemium):** PDF generation, payment integration (Stripe), asset loading are solved problems

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH (90%) | React Native + Web Audio API + VexFlow is proven stack used by multiple successful notation apps (Flat.io, Noteflight, parts of BandLab) |
| Features | HIGH (85%) | Table stakes well-defined by market analysis, differentiation (humming input) validated as gap but accuracy expectations require management |
| Architecture | HIGH (85%) | Layered monorepo with platform adapters is standard pattern for cross-platform audio apps, music data model design is well-established |
| Pitfalls | MEDIUM (80%) | Audio latency and transcription accuracy are known failure modes, but specific mitigation for this tech stack requires validation during prototyping |

**Overall confidence:** HIGH (85%)

The recommended stack (React Native + Web Audio + VexFlow) represents the current industry standard for cross-platform music apps. Architecture patterns are proven and well-documented. Primary uncertainties are execution risks (transcription accuracy, audio latency on mid-range Android devices) rather than fundamental approach risks.

### Gaps to Address

**During planning/execution:**

1. **Audio latency targets**: Research recommends <50ms minimum but actual achievable latency depends on device hardware—needs early prototyping on target devices (especially mid-range Android) to validate budget
   - **Action**: Phase 2 planning should include latency testing spike on representative devices

2. **Transcription accuracy expectations**: 60-70% accuracy cited but actual performance depends on model selection, audio quality, user behavior—needs user testing to validate correction workflow
   - **Action**: Phase 5 planning should include extensive beta testing with non-musicians

3. **SoundFont file sizes vs network/storage**: High-quality instrument samples are 10-50MB each, impacts download time and storage—needs bandwidth/storage budget and lazy loading strategy
   - **Action**: Phase 6 planning should define instrument priority list and asset optimization strategy

4. **Freemium conversion rate assumptions**: Recommended limits (3 scores, 2 instruments free) are hypotheses needing A/B testing
   - **Action**: Phase 6 should include analytics and iteration on limits based on beta user behavior

5. **Real-time collaboration complexity**: CRDT/Operational Transform for music notation is specialized—deferred to Phase 7+ but may be more complex than standard text collaboration
   - **Action**: If prioritized, Phase 7 needs dedicated research on music-specific collaboration patterns

## Sources

### Primary (HIGH confidence)

**Stack Research:**
- Official documentation: React Native (reactnative.dev), Expo (docs.expo.dev), Web Audio API (MDN), Tone.js (tonejs.github.io), VexFlow (vexflow.com)
- Industry analysis: Apps using this stack (Flat.io uses VexFlow, BandLab uses React Native, Soundtrap uses Web Audio API)
- Library maturity: VexFlow 4.x stable since 2020, Tone.js 14.x actively maintained, React Native 0.73 current stable

**Features Research:**
- Competitive analysis: MuseScore (open source, feature set analysis), Noteflight/Flat.io (freemium models), Finale/Sibelius/Dorico (professional features)
- Market positioning: Professional tools ($300-600 one-time or $15-30/month), consumer tools ($0-10/month freemium), gap for AI-assisted composition

**Architecture Research:**
- Established patterns: Layered monorepo for cross-platform apps, music data model design (MusicXML standard as reference), platform audio adapters
- Open source references: MuseScore libmscore architecture, VexFlow rendering approach, Web Audio API examples

### Secondary (MEDIUM confidence)

**Pitfalls Research:**
- Audio engineering best practices: Latency budgets for real-time music apps, buffer size optimization, platform audio APIs
- Music information retrieval: Pitch detection accuracy expectations (60-80% typical for monophonic), rhythm transcription challenges
- Freemium product design: Limit strategies from SaaS products (not music-specific)

**Transcription accuracy:**
- ML model performance: Research papers on pitch detection (Pitchy algorithm, Magenta models) but specific accuracy on humming input requires validation
- Correction workflow: Informed by UX patterns but needs testing with target users

### Tertiary (LOW confidence, needs validation)

- Specific latency achievable on mid-range Android devices (manufacturer fragmentation)
- Conversion rates for proposed freemium limits (industry benchmarks not music-specific)
- SoundFont licensing costs and availability for commercial use

---

*Research completed: 2026-01-25*
*Ready for roadmap: yes*
