# Features Research: Music Composition Apps

**Research Date:** 2026-01-25
**Project:** Cross-platform music composition app
**Target Users:** Non-musicians, hobbyists, professionals
**Business Model:** Freemium

---

## Executive Summary

Music composition software spans a wide spectrum from professional notation tools (Finale, Sibelius, Dorico) to accessible consumer apps (Flat.io, Noteflight, GarageBand). This research identifies three feature categories critical for a freemium cross-platform app targeting multiple user segments.

**Key Findings:**
- Table stakes features center on core notation editing, playback, and export
- Differentiators focus on input methods, collaboration, and AI-assisted composition
- The gap between professional and consumer tools is shrinking, with cloud-based apps adding advanced features
- Mobile-first and touch-optimized interfaces are increasingly important
- AI features (smart suggestions, auto-harmonization) are emerging differentiators

---

## 1. TABLE STAKES FEATURES
*Must-have features users expect in any music composition app. Without these, users will abandon the product.*

### 1.1 Core Notation Editing
**Complexity:** Medium
**Dependencies:** None (foundational)
**Why table stakes:** Basic expectation for any notation software

**Features:**
- Note input via mouse/touch (whole, half, quarter, eighth, sixteenth notes)
- Rest input and editing
- Basic note properties: pitch, duration, accidentals (sharp, flat, natural)
- Staff creation (treble, bass, alto, tenor clefs)
- Time signatures (4/4, 3/4, 6/8, etc.)
- Key signatures (all major/minor keys)
- Measure/bar management (add, delete, insert)
- Multi-voice editing (up to 4 voices per staff)
- Basic articulations (staccato, accent, tenuto, fermata)
- Dynamics markings (pp, p, mp, mf, f, ff, crescendo, diminuendo)
- Slurs and ties
- Undo/redo functionality

**Benchmark:**
- MuseScore (free): Full notation editing
- Noteflight (web): Complete browser-based editing
- Flat.io (web/mobile): Touch-optimized editing

### 1.2 Playback
**Complexity:** Medium-High
**Dependencies:** Audio engine, instrument samples
**Why table stakes:** Users need to hear what they've written

**Features:**
- Real-time playback of score
- Tempo control (BPM adjustment)
- Play/pause/stop controls
- Loop/repeat sections
- Basic instrument sounds (piano, strings, brass, woodwinds, percussion)
- Volume control per instrument/track
- Metronome during playback
- Visual cursor following playback position

**Benchmark:**
- All major tools provide basic MIDI playback
- Quality varies: professional tools have better samples
- Mobile apps often use lightweight web audio

### 1.3 Basic File Management
**Complexity:** Low-Medium
**Dependencies:** Cloud storage (for sync), local storage
**Why table stakes:** Users need to save and access their work

**Features:**
- Create new score
- Save score (auto-save critical for web/mobile)
- Open existing scores
- File versioning/history (at least basic)
- Score templates (blank, piano, string quartet, etc.)
- Duplicate/copy score
- Delete score
- Search/filter user's scores

**Benchmark:**
- Cloud-first apps (Flat.io, Noteflight): Automatic sync
- Desktop apps (MuseScore, Finale): Local + optional cloud
- Mobile apps: iCloud/Google Drive integration expected

### 1.4 Export Formats
**Complexity:** Medium-High
**Dependencies:** Format converters, rendering engines
**Why table stakes:** Users need to share and use their compositions elsewhere

**Features:**
- **Audio export** (MP3, WAV) - CRITICAL for free tier
- **PDF export** - Users expect this (can be paid tier)
- **MusicXML export** - Industry standard for interchange (often paid)
- **MIDI export** - For use in DAWs (often paid)
- Print functionality (PDF-based)

**Benchmark:**
- MuseScore: All formats free
- Noteflight: Audio free, PDF/MIDI paid
- Flat.io: Audio free, others paid
- **Recommendation:** Audio export free, PDF/MIDI/MusicXML paid tier

### 1.5 Mobile/Touch Experience
**Complexity:** High
**Dependencies:** Responsive design, touch gesture library
**Why table stakes:** Cross-platform means mobile must work well

**Features:**
- Touch-optimized UI (tap to select, drag to move)
- Pinch-to-zoom
- Two-finger pan/scroll
- Virtual piano keyboard for note input
- Responsive layout (adapts to screen size)
- Portrait and landscape modes
- Offline functionality (core editing without internet)

**Benchmark:**
- Flat.io: Excellent mobile experience
- Notion (iOS): Touch-first design
- StaffPad (iPad/Surface): Industry-leading touch interface

### 1.6 Instrument Support
**Complexity:** Medium
**Dependencies:** Sound libraries, MIDI mappings
**Why table stakes:** Users write for different instruments

**Features:**
- **Free tier:** Piano, guitar (2 instruments as specified)
- **Paid tier:** Full orchestra
  - Strings: violin, viola, cello, bass
  - Brass: trumpet, trombone, French horn, tuba
  - Woodwinds: flute, clarinet, oboe, bassoon, saxophone
  - Percussion: drums, timpani, xylophone, etc.
  - Other: voice (SATB), guitar, bass guitar, synthesizer
- Transpose instruments handled correctly (Bb trumpet, Eb alto sax, etc.)
- Proper ranges and clefs per instrument
- Instrument-specific notation (guitar tabs, drum notation)

**Benchmark:**
- Professional tools: 100+ instruments
- Consumer tools: 20-50 instruments
- **Recommendation:** Start with 25-30 key instruments for paid tier

---

## 2. COMPETITIVE DIFFERENTIATORS
*Features that set your app apart and justify choosing it over alternatives.*

### 2.1 CREATIVE INPUT METHODS ★ PRIMARY DIFFERENTIATOR
**Complexity:** Very High
**Dependencies:** Audio processing, ML models, pitch detection, rhythm analysis
**Why differentiating:** No major competitor offers comprehensive humming/tapping input

**Features:**

#### A. Humming/Singing to Notation
- Record audio via microphone
- Pitch detection and conversion to notes
- Automatic rhythm quantization
- Key detection (what key is the melody in?)
- Suggested time signature
- Confidence indicators (show uncertain notes for user review)
- Multi-pass recording (verse, chorus, bridge)
- Pitch correction options (snap to scale)

**Complexity breakdown:**
- Audio capture: Low
- Pitch detection: Medium (libraries exist: Aubio, Essentia)
- Rhythm quantization: High (harder than pitch)
- Key detection: Medium
- UI/UX for review/correction: High

**Benchmark:**
- ScoreCloud: Has humming input but limited adoption
- AnthemScore: Audio to notation but not real-time
- **Opportunity:** Make this seamless and accurate

#### B. Rhythm Tapping Input
- Tap tempo/rhythm on screen
- Record tap pattern
- Convert to note durations
- Suggest time signature from pattern
- Combine with hummed pitch for complete melody
- Metronome guidance during tapping

**Complexity:** Medium-High

#### C. Virtual Instrument Input
- On-screen piano keyboard (better than competitors)
- Guitar fretboard visualization
- Drum pad grid
- MIDI keyboard support (Bluetooth)
- Record performance with quantization
- Step sequencer mode (grid-based input)

**Complexity:** Medium

**Competitive Advantage:**
- Lowers barrier for non-musicians dramatically
- Unique selling point for marketing
- Justifies premium pricing for AI processing

### 2.2 AI-Assisted Composition
**Complexity:** Very High
**Dependencies:** ML models, training data, server-side processing
**Why differentiating:** Emerging category where early leaders will dominate

**Features:**
- **Auto-harmonization:** Add chords to a melody
- **Bass line generation:** Suggest bass notes for harmony
- **Chord suggestions:** "What chord comes next?" based on progression
- **Melody completion:** Suggest next notes based on existing pattern
- **Counter-melody generation:** Create complementary melodic line
- **Arrangement suggestions:** "This would sound good with strings"
- **Style transfer:** "Make this jazz / classical / pop"
- **Smart templates:** Genre-aware starting points

**Complexity breakdown:**
- Rule-based harmony: Medium (music theory algorithms)
- ML-based generation: Very High (requires training)
- Style transfer: Very High
- Integration into UX: High (must feel helpful, not intrusive)

**Monetization:** Premium feature, usage-based limits on free tier

**Benchmark:**
- Amper Music, AIVA: AI composition but not notation-focused
- MuseScore plugins: Basic auto-harmonization exists
- **Opportunity:** First notation app with integrated AI composition assistant

### 2.3 Real-Time Collaboration
**Complexity:** Very High
**Dependencies:** WebSocket/real-time sync, conflict resolution, cloud infrastructure
**Why differentiating:** Few notation apps do this well

**Features:**
- Multiple users editing same score simultaneously
- Live cursor showing where others are editing
- Comment threads on specific measures
- Version history with named versions
- Change tracking (who changed what)
- Permissions (view-only, edit, admin)
- Share via link (public/private)
- In-app chat during collaboration session

**Complexity breakdown:**
- Real-time sync: Very High (Operational Transform or CRDT)
- Conflict resolution: High
- Permissions system: Medium
- UI for collaboration: Medium

**Benchmark:**
- Flat.io: Has collaboration
- Noteflight: Has sharing but limited real-time
- Google Docs-level collaboration doesn't exist in notation yet
- **Opportunity:** "Google Docs for music notation"

### 2.4 Learning/Education Features
**Complexity:** Medium-High
**Dependencies:** Content creation, tutorial system
**Why differentiating:** Aligns with "accessible to everyone" mission

**Features:**
- **Interactive tutorials:** Learn notation basics in-app
- **Guided composition exercises:** "Write a 4-bar melody in C major"
- **Music theory hints:** Tooltips explaining concepts
- **Error detection:** "This note is outside the instrument's range"
- **Practice mode:** Hide notes, play them back, user guesses
- **Progress tracking:** Gamification for learning
- **Lesson library:** Pre-made exercises
- **Integration with music education curriculum:** K-12 alignment

**Monetization:** Basic lessons free, advanced content paid

**Benchmark:**
- Flowkey, Simply Piano: Interactive learning for instruments
- Noteflight Learn: Education-focused version
- **Opportunity:** Combine composition with learning

### 2.5 Advanced Playback/Performance
**Complexity:** High
**Dependencies:** High-quality samples, audio engine
**Why differentiating:** Most free/cheap apps have poor playback

**Features:**
- **High-quality instrument samples:** Not basic MIDI
- **Humanization:** Slight tempo/velocity variations for realism
- **Dynamics interpretation:** Actually play louder at forte
- **Articulation awareness:** Staccato sounds short
- **Swing/groove settings:** Jazz feel, shuffle
- **Mixer interface:** Per-track EQ, reverb, panning
- **Click track with customization:** Different sounds, accents
- **Slow-down for practice:** 50% speed without pitch change
- **Export with effects:** Rendered audio includes mixer settings

**Benchmark:**
- Dorico: Excellent playback engine
- Sibelius: Good playback with paid sound library
- Notion (iOS): Very good mobile playback
- MuseScore: Decent free playback
- **Opportunity:** Best-in-class playback at accessible price

### 2.6 Smart Templates & Genre Awareness
**Complexity:** Medium
**Dependencies:** Template library, genre classification
**Why differentiating:** Helps beginners get started quickly

**Features:**
- Genre-specific templates (jazz chart, lead sheet, choir arrangement)
- Smart defaults per genre (swing in jazz, 4/4 in pop)
- Recommended instruments per genre
- Style guides (chord symbol conventions in jazz vs classical)
- Example scores by genre for inspiration
- "Start from song" - import MIDI/audio and edit

**Complexity:** Medium (mostly content creation)

**Benchmark:**
- Most apps have basic templates
- **Opportunity:** Deep genre-specific intelligence

---

## 3. ANTI-FEATURES
*Features to deliberately NOT build, at least initially.*

### 3.1 Desktop-Only Features
**Why avoid:** Cross-platform web/mobile focus

**Examples:**
- Native desktop app (start with web, PWA for "installed" feel)
- Advanced keyboard shortcuts (mobile can't use them)
- Features requiring powerful local CPU (do AI server-side)

**Rationale:** Web-first keeps codebase simpler, enables real-time collaboration, reaches all platforms. Can add Electron wrapper later if needed.

### 3.2 DAW-Level Audio Production
**Why avoid:** Out of scope, different product category

**Examples:**
- Multi-track audio recording
- Audio effects plugins (VST/AU)
- Full mixer with compression/EQ per track (basic mixer OK)
- Sample library management
- Automation lanes

**Rationale:** GarageBand, Logic, Ableton already do this. Stay focused on notation and composition. Users can export MIDI to DAW if they want production features.

### 3.3 Advanced Engraving/Publishing
**Why avoid:** Niche professional need, very complex

**Examples:**
- Pixel-perfect layout control (professional engraving)
- Advanced spacing algorithms (optical spacing)
- Custom fonts/glyphs
- Multi-page layout with master pages
- Publishing-quality part extraction with formatting

**Rationale:** Finale and Dorico serve professional publishers. 95% of users just want "looks good enough to share." Focus on ease of use over engraving perfection.

### 3.4 Extensive Plugin Ecosystem
**Why avoid:** Premature at launch

**Examples:**
- Third-party plugin API
- Plugin marketplace
- Scripting language for automation

**Rationale:** Plugins add complexity, security concerns, support burden. Wait until core product is solid and user base demands it. MuseScore has plugins but they're niche.

### 3.5 Offline-First Desktop Architecture
**Why avoid:** Conflicts with collaboration goals

**Examples:**
- Local file system as primary storage
- No cloud account required
- Offline-only mode

**Rationale:** Collaboration and sync require cloud-first architecture. Offline editing should work (service worker), but cloud is primary. Users who want offline-only can use MuseScore.

### 3.6 Social Network Features
**Why avoid:** Scope creep, moderation burden

**Examples:**
- User profiles with followers
- Social feed of compositions
- Comments/likes on public scores
- Messaging between users
- Score discovery/recommendation engine

**Rationale:** Can add basic sharing (public links, embedding) without building a social network. Community features are a distraction from core product. Can revisit later if product-market fit is strong.

### 3.7 Video Sync/Scoring to Picture
**Why avoid:** Niche feature for film composers

**Examples:**
- Import video file
- Sync notation to video timecode
- Hit point markers
- Streamers and punches

**Rationale:** Very specific to film/TV scoring. Tools like Cubase and Logic do this for professionals. Not relevant to target users (non-musicians, hobbyists).

---

## 4. FEATURE DEPENDENCIES & PHASING

### Phase 1: MVP (Table Stakes)
**Goal:** Functional notation app that can compete with free alternatives

**Features:**
1. Core notation editing (1.1)
2. Basic playback (1.2)
3. File management with cloud sync (1.3)
4. Audio export (1.4 - subset)
5. Basic mobile UI (1.5 - subset)
6. 2 instruments for free, 20 for paid (1.6 - subset)

**Dependencies:**
- Cloud infrastructure (auth, storage, sync)
- Audio engine (Web Audio API)
- Responsive UI framework
- Payment processing for premium

**Timeline estimate:** 4-6 months with small team

### Phase 2: Differentiation (Primary)
**Goal:** Unique features that justify market entry

**Features:**
1. Humming to notation (2.1A) - THE killer feature
2. Tapping input (2.1B)
3. Virtual instrument input (2.1C)
4. Basic AI harmonization (2.2 - subset)
5. Improved playback quality (2.5 - subset)

**Dependencies:**
- ML models for pitch detection
- Audio processing pipeline
- Higher-quality instrument samples
- Server capacity for AI processing

**Timeline estimate:** 3-4 months after MVP

### Phase 3: Advanced Features
**Goal:** Competitive moat and retention

**Features:**
1. Real-time collaboration (2.3)
2. Full AI composition assistant (2.2)
3. Learning/education mode (2.4)
4. Advanced playback/mixer (2.5)
5. Full instrument library (1.6 - complete)

**Dependencies:**
- Real-time sync infrastructure
- Advanced ML models
- Educational content creation
- Professional sample library licensing

**Timeline estimate:** 6-9 months, can be parallel work streams

---

## 5. COMPLEXITY ANALYSIS

### High-Complexity Features (Highest Risk/Investment)
1. **Real-time collaboration** (2.3) - Infrastructure and conflict resolution
2. **Humming to notation** (2.1A) - ML accuracy and UX polish
3. **AI composition assistant** (2.2) - Model training and quality
4. **Cross-platform mobile** (1.5) - Touch UX and performance

**Mitigation:**
- Prototype early
- Use existing libraries where possible (don't build ML from scratch)
- Start with simple versions (collaboration: async first, then real-time)
- Budget for iteration

### Medium-Complexity Features
1. **Playback engine** (1.2, 2.5) - Web Audio API is capable but needs tuning
2. **Export formats** (1.4) - MusicXML and MIDI have libraries
3. **File management/sync** (1.3) - Use Firebase or similar
4. **Learning features** (2.4) - Content creation effort, not technical complexity

### Low-Complexity Features
1. **Basic notation editing** (1.1) - Well-understood problem
2. **Instrument library** (1.6) - Mostly content acquisition
3. **Templates** (2.6) - Content creation
4. **UI/UX** - Designable, iterative

---

## 6. FEATURE INTERDEPENDENCIES

```
Core Notation (1.1)
  ├─> Playback (1.2) - needs notation data structure
  ├─> File Management (1.3) - needs save format
  ├─> Export (1.4) - needs notation data
  └─> Mobile UI (1.5) - needs touch editing

Humming Input (2.1A)
  └─> Core Notation (1.1) - generates notation data

AI Features (2.2)
  ├─> Core Notation (1.1) - modifies notation
  └─> Music Theory Engine - needs harmonic analysis

Collaboration (2.3)
  ├─> File Management (1.3) - multi-user storage
  ├─> Cloud Sync - operational transforms
  └─> Permissions System - access control

Learning Features (2.4)
  ├─> Core Notation (1.1) - exercises use notation
  ├─> Playback (1.2) - play examples
  └─> Progress Tracking - separate system
```

**Critical Path:**
Core Notation → Playback → File Management → MVP Launch → Humming Input → AI Features

**Parallel Development Possible:**
- Mobile UI can develop alongside desktop
- Learning content can be created while building platform
- Instrument samples can be acquired during early phases

---

## 7. COMPETITIVE POSITIONING

### vs. Professional Tools (Finale, Sibelius, Dorico)
**Their strengths:** Engraving quality, advanced features, publisher workflows
**Your advantages:** Price (freemium), accessibility (humming input), modern UX, collaboration
**Target users you can steal:** Hobbyists paying $15/mo for Sibelius but using 20% of features

### vs. Free Tools (MuseScore)
**Their strengths:** Fully free, large community, desktop power
**Your advantages:** Better mobile, humming input, AI features, collaboration, modern UI
**Target users you can steal:** Mobile users, educators wanting collaboration

### vs. Consumer Web Apps (Flat.io, Noteflight)
**Their strengths:** Easy to use, web-based, good mobile
**Your advantages:** Humming input (huge), AI composition help, better playback
**Target users you can steal:** Beginners struggling with notation, educators

### vs. DAWs with Notation (Logic, Cubase)
**Their strengths:** Full production environment
**Your advantages:** Better notation (DAW notation is an afterthought), dedicated composition focus
**Target users you can steal:** Composers who don't need full production, prefer notation-first workflow

---

## 8. RECOMMENDATIONS FOR REQUIREMENTS PHASE

### Must-Have for MVP
1. Solid core notation editing - this must work flawlessly
2. Good-enough playback - doesn't need to be amazing, but can't sound terrible
3. Cloud sync that never loses data - reliability over features
4. Mobile that actually works - not "technically functional" but truly usable
5. Audio export that sounds decent - users will share these

### Must-Have for Post-MVP (Phase 2)
1. Humming to notation - this is the product differentiator, delay it and you're just another notation app
2. At least basic AI harmonization - table stakes for "modern" music app in 2026

### Nice-to-Have (Can Delay)
1. Real-time collaboration - async sharing is fine initially
2. Education features - can add after product-market fit
3. Advanced playback - basic is fine, upgrade later
4. Full instrument library - start small

### Features to Validate Before Building
1. **Humming accuracy** - Prototype this ASAP. If it doesn't work well, the whole differentiator fails
2. **Mobile notation UX** - Test with real users. Desktop notation patterns don't translate
3. **AI quality** - Bad AI is worse than no AI. Validate before launching

### Freemium Tier Boundaries (Recommend Testing)
**Proposed Free Tier:**
- 3 scores (as specified)
- 2 instruments (piano + one other)
- Up to 50 measures per score
- Audio export only
- 1 humming conversion per day (limit AI costs)
- No collaboration
- Watermark on audio exports

**Proposed Paid Tier ($9.99/mo or $99/yr):**
- Unlimited scores
- All instruments (30+)
- Unlimited measures
- PDF/MIDI/MusicXML export
- Unlimited humming/tapping input
- Full AI features (harmonization, suggestions)
- Real-time collaboration
- No watermarks
- Priority support

**Why this works:**
- Free tier is useful (can make real music)
- But limits push serious users to paid (3 scores fills up fast)
- AI features in paid tier justify cost and limit server expenses
- Collaboration in paid tier encourages team/educator accounts

---

## 9. RISK ASSESSMENT

### High Risk
1. **Humming accuracy** - If this doesn't work well, core differentiator fails
   - Mitigation: Extensive testing, ML iteration, fallback manual editing
2. **Mobile performance** - Notation UI is complex, mobile devices limited
   - Mitigation: Progressive enhancement, test on old devices
3. **AI quality/cost** - Bad AI suggestions frustrate users, good AI costs money
   - Mitigation: Rate limiting, hybrid rule-based + ML, premium feature

### Medium Risk
1. **Cross-platform consistency** - Same experience on web/iOS/Android is hard
   - Mitigation: Shared code (React Native Web), design system
2. **Audio playback quality** - Web Audio has limitations vs native
   - Mitigation: High-quality samples, accept some limitations
3. **Collaboration conflicts** - Two users editing same measure
   - Mitigation: Use proven CRDT library, start with async sharing

### Low Risk
1. **Basic notation** - Solved problem, libraries exist
2. **File storage** - Cloud providers handle this
3. **Payment processing** - Stripe/etc are reliable

---

## 10. OPEN QUESTIONS FOR REQUIREMENTS

1. **Humming input UX:** How many passes can users do? Can they re-record sections? How much manual correction is acceptable?

2. **Freemium limits:** Are 3 scores enough to hook users but limiting enough to convert? Test hypothesis.

3. **Mobile-first or desktop-first:** Which platform should be the primary development target?

4. **AI feature scope:** Start with rule-based harmonization or invest in ML immediately?

5. **Collaboration timing:** Phase 1 or Phase 3? Async sharing might be enough initially.

6. **Instrument sample licensing:** Budget for commercial samples vs free/open-source quality trade-off?

7. **Export format priority:** PDF or MIDI more important for initial users?

8. **Learning features integration:** Separate "modes" or integrated into main composer?

9. **Offline capability:** How much works without internet? All editing or just viewing?

10. **Data sovereignty:** Where are scores stored (region-specific)? Privacy implications for humming/audio input?

---

## CONCLUSION

Music composition apps span a wide feature spectrum. For a freemium cross-platform app targeting multiple user segments, the strategy should be:

**Table Stakes (Must Build):**
- Core notation editing with standard features
- Decent playback and audio export
- Solid mobile experience
- Cloud sync and file management

**Differentiators (Competitive Advantage):**
- Humming/tapping to notation (PRIMARY)
- AI-assisted composition
- Real-time collaboration
- Learning/education features

**Anti-Features (Don't Build):**
- Professional engraving quality
- DAW-level audio production
- Offline-first architecture
- Social network features

**Phasing Strategy:**
1. MVP: Table stakes features, basic but solid
2. Phase 2: Humming input and basic AI (the differentiators)
3. Phase 3: Advanced features (collaboration, learning, advanced AI)

**Key Success Factors:**
- Humming input must work well (90%+ accuracy or fail fast)
- Mobile UX must be genuinely good, not just functional
- Freemium limits must balance value and conversion
- AI features must feel helpful, not gimmicky

The market gap is clear: professional tools are too complex and expensive for most users, free tools lack modern features and UX, consumer apps are limited. A well-executed product with humming input and AI composition assistance could capture significant market share across all three user segments (non-musicians, hobbyists, professionals seeking modern tools).
