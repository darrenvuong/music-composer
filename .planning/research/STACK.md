# Stack Research: Cross-Platform Music Composition App

**Research Date:** 2025-01-25
**Milestone:** Greenfield
**Context:** Research standard stack for building a cross-platform music composition app from scratch

---

## Executive Summary

For a cross-platform music composition app with audio processing, MIDI, and real-time playback targeting web, iOS, and Android, the recommended stack is:

**Core Framework:** React Native (0.73+) with Expo (SDK 50+)
**Audio Engine:** Web Audio API (web) + react-native-track-player/Oboe (native)
**MIDI Processing:** @tonaljs/tonal + midi-writer-js
**Music Notation:** VexFlow 4.x or alphaTab
**Audio Analysis:** Pitchy or ML Kit Sound Classification
**Backend:** Node.js + Express/Fastify with PostgreSQL
**Cloud Audio:** Firebase Storage or AWS S3

**Confidence:** 85% - Based on industry patterns, library maturity, and cross-platform requirements

---

## 1. Cross-Platform Framework

### Recommended: React Native + Expo

**Version:** React Native 0.73+ with Expo SDK 50+

**Rationale:**
- **Cross-platform reach:** Single codebase for iOS, Android, and web (via React Native Web)
- **Audio library ecosystem:** Mature audio libraries (expo-av, react-native-track-player)
- **Performance:** Native bridge allows low-latency audio processing
- **Developer experience:** Hot reload, OTA updates, large community
- **Music app precedent:** Used by apps like SoundCloud, Spotify (parts), and numerous music production apps

**Key Dependencies:**
```json
{
  "react-native": "^0.73.0",
  "expo": "^50.0.0",
  "react-native-web": "^0.19.10"
}
```

**Alternatives Considered:**

**Flutter (NOT recommended for this use case)**
- **Why not:** Weaker audio processing ecosystem compared to React Native
- **Audio limitations:** flutter_sound is less mature than RN audio libraries
- **Web audio gap:** Flutter web has limited Web Audio API integration
- **MIDI support:** Limited MIDI library support compared to JavaScript ecosystem
- **When to reconsider:** If team has strong Dart expertise and audio requirements are simplified

**Native (Swift/Kotlin) with shared logic**
- **Why not:** 2-3x development time, harder to maintain
- **When to reconsider:** If absolute maximum performance is required (professional DAW-level app)

**Confidence:** 90%

---

## 2. Audio Processing & Playback

### Web Platform

**Recommended: Web Audio API + Tone.js**

**Version:** Tone.js 14.x (latest stable)

**Rationale:**
- **Standard:** Web Audio API is the browser standard for audio processing
- **Tone.js abstraction:** Simplifies scheduling, synthesis, and effects
- **Low latency:** Supports real-time playback with minimal delay
- **Synthesis:** Built-in synthesizers for instrument sounds
- **Transport system:** Precise timing for music playback

**Key Dependencies:**
```json
{
  "tone": "^14.7.77",
  "soundfont-player": "^0.12.0"
}
```

### iOS/Android Platform

**Recommended: expo-av + react-native-track-player**

**Versions:**
- expo-av: ^13.10.0
- react-native-track-player: ^4.0.0

**Rationale:**
- **expo-av:** Official Expo audio library, handles playback and recording
- **react-native-track-player:** Background audio, playback controls, lower latency
- **Native performance:** Uses AVAudioEngine (iOS) and ExoPlayer (Android)
- **Playback controls:** Lock screen controls, notifications
- **Format support:** MP3, WAV, AAC, MIDI (via custom synthesis)

**Alternative: react-native-sound**
- Simpler API but less features
- No background playback support
- Consider for simpler playback needs

**For Advanced Audio Processing:**

**Recommended: Oboe (Android) + AVAudioEngine (iOS) via native modules**

**Rationale:**
- **Ultra-low latency:** Required for real-time MIDI playback
- **Professional quality:** Used by music apps like FL Studio Mobile
- **Direct hardware access:** Bypasses high-level abstractions
- **Trade-off:** Requires native code (Swift/Kotlin), increases complexity

**When to use:** If expo-av latency (50-100ms) is too high for real-time MIDI playback

**Confidence:** 85%

---

## 3. MIDI Processing

### Recommended: @tonaljs/tonal + midi-writer-js + WebMIDI API

**Versions:**
- @tonaljs/tonal: ^5.0.0
- midi-writer-js: ^2.1.4
- webmidi: ^3.1.0 (web only)

**Rationale:**
- **@tonaljs/tonal:** Music theory library (notes, scales, chords, intervals)
- **midi-writer-js:** Generate MIDI files from notation data
- **WebMIDI API:** Browser standard for MIDI device communication (web)
- **Modular:** Mix and match components as needed

**Example Stack:**
```javascript
// Music theory & note manipulation
import { Note, Scale, Chord } from '@tonaljs/tonal';

// MIDI file generation
import MidiWriter from 'midi-writer-js';

// MIDI playback (web)
import { WebMidi } from 'webmidi';
```

**Alternative: tone/midi**
- Part of Tone.js ecosystem
- Good for MIDI file parsing
- Less comprehensive than dedicated MIDI libraries

**For MIDI Playback (Convert to Audio):**

**Recommended: @magenta/music (Google Magenta) or soundfont-player**

**Versions:**
- @magenta/music: ^1.23.0
- soundfont-player: ^0.12.0

**Rationale:**
- **SoundFont support:** Use high-quality instrument samples (SF2 format)
- **Web Audio integration:** Works with Web Audio API for playback
- **Magenta:** Includes ML models for music generation (future feature potential)
- **soundfont-player:** Lightweight, focuses on SoundFont playback

**Trade-off:** SoundFont files are large (10-50MB per instrument set)
**Solution:** Lazy load instruments, use CDN, or stream samples

**Confidence:** 80%

---

## 4. Music Notation Rendering

### Recommended: VexFlow 4.x

**Version:** VexFlow 4.2+

**Rationale:**
- **Industry standard:** Used by MuseScore, Flat.io, Noteflight
- **Comprehensive:** Supports complex notation (dynamics, articulations, tablature)
- **Rendering:** Canvas and SVG output
- **Active development:** Regular updates, strong community
- **Engraving quality:** Professional-looking sheet music

**Key Features:**
- Multi-voice support
- Guitar tablature
- Chord symbols
- Percussion notation
- MusicXML import/export (via third-party libraries)

**Alternative: alphaTab**

**Version:** alphaTab 1.3+

**When to use:**
- If guitar tablature is primary focus
- Need Guitar Pro file import
- Want built-in audio playback (has integrated synthesizer)

**Why VexFlow preferred:**
- Better for traditional notation
- More flexible styling
- Smaller bundle size
- Better React integration

**NOT Recommended: OSMD (OpenSheetMusicDisplay)**
- Heavier (larger bundle)
- Slower rendering for interactive editing
- Better for read-only display than editing

**Confidence:** 90%

---

## 5. Audio Transcription (Pitch Detection)

### Recommended: Pitchy or ML Kit Sound Classification

**For Basic Pitch Detection:**

**Pitchy (JavaScript)**

**Version:** pitchy ^4.0.0

**Rationale:**
- **Autocorrelation algorithm:** Accurate pitch detection
- **Real-time:** Works with Web Audio API
- **Lightweight:** Small bundle size (~5KB)
- **Simple API:** Easy to integrate

**Limitations:**
- Monophonic only (single note at a time)
- Requires clean audio input
- No musical context understanding

**For Advanced Transcription:**

**ML Kit Sound Classification + Custom Model**

**Alternative: Magenta's DDSP or Onsets and Frames**

**Version:** @magenta/music ^1.23.0

**Rationale:**
- **Polyphonic:** Can detect multiple notes
- **Context-aware:** Understands musical patterns
- **Google-backed:** Used in production apps
- **Pre-trained models:** Ready to use

**Trade-offs:**
- Larger model size (10-50MB)
- Requires TensorFlow.js
- Higher latency (100-300ms)
- More complex integration

**Recommended Approach:**
1. **MVP:** Use Pitchy for simple humming transcription (monophonic)
2. **Future:** Upgrade to ML-based polyphonic transcription

**For Production-Grade:**

**Essentia.js + Custom ML Model**

**Version:** essentia.js 0.1.3

**When to use:**
- Need professional-grade audio analysis
- Want to extract additional features (tempo, key, timbre)
- Have budget for custom ML model training

**Confidence:** 70% (emerging field, rapidly evolving)

---

## 6. Audio File Processing

### Recommended: FFmpeg.wasm (Web) + expo-av (Native)

**Version:** @ffmpeg/ffmpeg ^0.12.0

**Rationale:**
- **Format conversion:** MP3, WAV, AAC, OGG
- **Web Audio compatibility:** Convert to formats supported by browsers
- **Compression:** Reduce file sizes for storage/streaming
- **Metadata:** Embed ID3 tags

**Web Implementation:**
```javascript
import { FFmpeg } from '@ffmpeg/ffmpeg';
// Convert audio formats in browser
```

**Native Implementation:**
```javascript
import { Audio } from 'expo-av';
// Use native codecs for file processing
```

**Alternative: lamejs (MP3 encoding only)**
- Lighter weight
- Use if only need MP3 export
- No decoding capabilities

**Confidence:** 85%

---

## 7. Backend Stack

### Recommended: Node.js + Express/Fastify + PostgreSQL

**Versions:**
- Node.js: 20 LTS (20.11.0+)
- Express: ^4.18.0 or Fastify: ^4.26.0
- PostgreSQL: 16+
- Prisma ORM: ^5.9.0

**Rationale:**
- **Node.js:** Shares JavaScript with frontend, large ecosystem
- **Express/Fastify:** Mature, performant, well-documented
- **PostgreSQL:** Robust, handles complex queries, JSONB for flexible schemas
- **Prisma:** Type-safe ORM, great DX, handles migrations

**Schema Considerations:**
- User accounts and authentication
- Sheet music compositions (store as JSON/MusicXML)
- Audio file metadata (links to storage)
- Freemium tier tracking

**Alternative: Supabase (Backend-as-a-Service)**

**Version:** @supabase/supabase-js ^2.39.0

**When to use:**
- Want to move faster (auth, storage, DB out of the box)
- Smaller team
- Don't need custom backend logic

**Why traditional backend preferred:**
- More control over audio processing pipelines
- Custom MIDI conversion logic
- Better for complex business logic
- Easier to optimize for audio file handling

**Confidence:** 90%

---

## 8. Authentication & User Management

### Recommended: Supabase Auth or Firebase Auth

**Versions:**
- @supabase/supabase-js: ^2.39.0
- firebase: ^10.7.0

**Rationale:**
- **Supabase:** Open source, PostgreSQL-backed, generous free tier
- **Firebase:** Mature, battle-tested, excellent docs
- **Social logins:** Google, Apple, Facebook out of the box
- **Security:** Handles tokens, sessions, password resets
- **Freemium support:** Easy to add subscription tiers

**Alternative: Auth0 or Clerk**
- More expensive
- Better for enterprise features
- Overkill for MVP

**Recommendation:** Start with Supabase Auth (free tier, easy upgrade path)

**Confidence:** 95%

---

## 9. Cloud Storage (Audio Files)

### Recommended: AWS S3 or Firebase Storage

**Rationale:**
- **S3:** Industry standard, cheap, reliable, CDN integration (CloudFront)
- **Firebase Storage:** Easier setup, Google Cloud integration, good free tier
- **Audio files:** Large files (MP3s, WAVs) need object storage
- **CDN:** Critical for fast audio streaming globally

**Cost Comparison (estimated for 10k users):**
- S3: ~$20-50/month
- Firebase: ~$25-60/month
- Both have free tiers for early stage

**Recommendation:** Firebase Storage for MVP (faster setup), migrate to S3 if costs scale

**NOT Recommended:**
- Storing audio files in database (PostgreSQL) - too expensive, slow
- Self-hosted storage - operational complexity

**Confidence:** 95%

---

## 10. Real-Time Features (Future)

### Recommended: WebSockets (Socket.io) or WebRTC

**For Collaboration Features:**

**Socket.io (Simple real-time updates)**
- Version: ^4.6.0
- Use case: Live collaboration on sheet music
- Pros: Easy to implement, works everywhere
- Cons: Not peer-to-peer, server overhead

**WebRTC (Peer-to-peer audio/data)**
- Use case: Real-time audio jamming, low-latency collaboration
- Pros: Ultra-low latency, no server relay
- Cons: Complex NAT traversal, requires TURN server

**Recommendation:** Defer until post-MVP, start with Socket.io if needed

**Confidence:** 80%

---

## 11. PDF Export

### Recommended: VexFlow + jsPDF or React-PDF

**Versions:**
- jspdf: ^2.5.1
- @react-pdf/renderer: ^3.3.0

**Rationale:**
- **VexFlow:** Already rendering notation, can export to SVG
- **jsPDF:** Convert SVG to PDF in browser
- **React-PDF:** Server-side PDF generation (better quality)

**Approach:**
1. Render notation with VexFlow
2. Export to SVG
3. Convert SVG to PDF with jsPDF (client-side) or React-PDF (server-side)

**Alternative: PDFKit**
- Node.js library for server-side generation
- More control over layout
- Better for complex documents

**Confidence:** 85%

---

## 12. Development Tools

### Required Tools

**Package Manager:**
- npm (comes with Node.js) or yarn ^1.22.0
- pnpm ^8.0.0 (faster, more efficient)

**Build Tools:**
- Metro (React Native bundler, included with RN)
- Webpack 5 or Vite 5 (for web build)
- EAS Build (Expo Application Services for app builds)

**Testing:**
- Jest ^29.7.0 (unit tests)
- React Native Testing Library ^12.4.0
- Detox ^20.0.0 (E2E testing for native apps)

**Code Quality:**
- TypeScript ^5.3.0 (type safety, critical for complex audio code)
- ESLint ^8.56.0
- Prettier ^3.2.0

**Version Control:**
- Git + GitHub/GitLab
- Git LFS (Large File Storage) for audio samples and SoundFonts

**Confidence:** 95%

---

## 13. What NOT to Use

### Avoid These Technologies

**1. Ionic/Cordova**
- **Why:** Outdated, performance issues with audio
- **Instead:** Use React Native

**2. Native Script**
- **Why:** Smaller ecosystem, less audio library support
- **Instead:** Use React Native

**3. jQuery**
- **Why:** Legacy, not designed for audio apps
- **Instead:** Use React

**4. PHP Backend**
- **Why:** Not ideal for real-time audio processing, smaller audio library ecosystem
- **Instead:** Use Node.js

**5. MongoDB**
- **Why:** Not optimal for structured music data, relational queries needed
- **Instead:** Use PostgreSQL

**6. Flash (obviously)**
- **Why:** Deprecated, insecure
- **Instead:** Use Web Audio API

**7. ABCJS (for notation)**
- **Why:** Limited notation support compared to VexFlow
- **Instead:** Use VexFlow

**8. Custom Audio Codecs**
- **Why:** Browser/native support for standard formats is excellent
- **Instead:** Use MP3, WAV, AAC

---

## 14. Technology Risk Assessment

### High Confidence (90-95%)
- React Native + Expo for cross-platform
- Web Audio API + Tone.js for web audio
- VexFlow for notation rendering
- PostgreSQL for database
- Supabase/Firebase for auth
- AWS S3/Firebase Storage for audio files

### Medium Confidence (80-89%)
- React-native-track-player for native audio
- @tonaljs/tonal for MIDI processing
- soundfont-player for MIDI playback
- FFmpeg.wasm for audio conversion

### Lower Confidence (70-79%)
- Pitchy for pitch detection (emerging field)
- Specific ML models for audio transcription
- Real-time collaboration stack (early to decide)

### Needs Validation
- Exact latency requirements (may require native audio modules)
- SoundFont file sizes vs. network bandwidth
- Peak concurrent users for backend scaling

---

## 15. Recommended MVP Stack (Priority Order)

### Phase 1: Core Music Creation (Months 1-3)

```javascript
// Frontend
"react-native": "^0.73.0"
"expo": "^50.0.0"
"react-native-web": "^0.19.10"
"typescript": "^5.3.0"

// Music Notation
"vexflow": "^4.2.0"

// Music Theory & MIDI
"@tonaljs/tonal": "^5.0.0"
"midi-writer-js": "^2.1.4"

// Audio Playback (Web)
"tone": "^14.7.77"
"soundfont-player": "^0.12.0"

// Audio Playback (Native)
"expo-av": "^13.10.0"
"react-native-track-player": "^4.0.0"

// Backend
"node": "20.11.0"
"express": "^4.18.0"
"prisma": "^5.9.0"
"postgresql": "16"

// Auth & Storage
"@supabase/supabase-js": "^2.39.0"

// File Export
"jspdf": "^2.5.1"
```

### Phase 2: Audio Transcription (Months 4-5)

```javascript
// Basic pitch detection
"pitchy": "^4.0.0"

// Advanced ML (future)
"@magenta/music": "^1.23.0"
"@tensorflow/tfjs": "^4.17.0"
```

### Phase 3: Advanced Features (Months 6+)

```javascript
// Audio processing
"@ffmpeg/ffmpeg": "^0.12.0"

// Real-time collaboration
"socket.io": "^4.6.0"
"socket.io-client": "^4.6.0"
```

---

## 16. Architecture Recommendations

### Monorepo Structure

```
/
├── apps/
│   ├── mobile/          # React Native (iOS + Android)
│   ├── web/             # React Native Web
│   └── backend/         # Node.js API
├── packages/
│   ├── music-engine/    # MIDI, audio processing logic
│   ├── notation/        # VexFlow wrapper
│   ├── ui/              # Shared components
│   └── types/           # TypeScript types
├── assets/
│   └── soundfonts/      # Instrument samples
└── package.json
```

**Tool:** Turborepo or Nx for monorepo management

### State Management

**Recommended: Zustand or Redux Toolkit**

**Versions:**
- zustand: ^4.5.0
- @reduxjs/toolkit: ^2.1.0

**Rationale:**
- Complex state (music composition, playback state, user data)
- Zustand: Simpler, less boilerplate
- Redux Toolkit: More powerful, better devtools

**Recommendation:** Start with Zustand, migrate to Redux if complexity grows

---

## 17. Performance Considerations

### Audio Latency Targets

**Acceptable Latency:**
- **Casual users:** 100-200ms (achievable with expo-av)
- **Musicians:** <50ms (requires Oboe/AVAudioEngine)

**Recommendation:** Start with expo-av, add native modules if user feedback demands it

### Bundle Size

**Web App Targets:**
- Initial load: <500KB (gzipped)
- Lazy load: VexFlow, Tone.js, SoundFonts on demand

**Mobile App:**
- Base app: <50MB
- SoundFonts: Download on demand or include top 5 instruments

### Offline Support

**Critical:** Music composition should work offline
**Solution:**
- IndexedDB (web) / AsyncStorage (native) for compositions
- Local audio synthesis
- Sync to cloud when online

---

## 18. Open Questions & Risks

### Questions to Validate

1. **Audio latency requirements:** How fast must MIDI → audio playback be?
2. **Instrument quality:** SoundFonts vs. synthesized audio trade-offs?
3. **Offline-first:** How critical is full offline functionality?
4. **Collaboration:** Is real-time collaboration in MVP scope?
5. **Platform priority:** Launch on all platforms simultaneously or phase (web → mobile)?

### Technical Risks

1. **SoundFont file sizes:** May require streaming or progressive loading
2. **Cross-platform audio latency:** May need platform-specific optimizations
3. **Pitch detection accuracy:** Humming transcription is challenging, may need user training or guided input
4. **App store approval:** Music apps sometimes face scrutiny for audio quality/licensing

### Mitigation Strategies

1. **Audio latency:** Prototype early with expo-av, benchmark against requirements
2. **SoundFonts:** Start with small instrument set (piano, guitar, drums), expand based on usage
3. **Pitch detection:** Set user expectations ("works best in quiet environment"), add visual feedback
4. **App store:** Ensure all audio samples/SoundFonts are properly licensed or use royalty-free sources

---

## 19. Version Management Strategy

### Dependency Pinning

**Strategy:** Pin major and minor versions, allow patch updates

```json
{
  "react-native": "~0.73.0",  // Allow patches
  "tone": "^14.7.0",           // Allow minor updates
  "expo": "~50.0.0"            // Pin to SDK version
}
```

**Rationale:**
- Audio libraries can have breaking changes in minor versions
- Expo SDK versions must match exactly
- Security patches should auto-update

### Update Schedule

**Monthly:** Check for security updates
**Quarterly:** Review and update dependencies
**Annually:** Major version upgrades (React Native, Node.js LTS)

---

## 20. Final Recommendations

### Immediate Next Steps

1. **Prototype audio latency** with expo-av + Tone.js to validate performance
2. **Test VexFlow** with sample sheet music to validate notation requirements
3. **Benchmark pitch detection** with Pitchy using humming samples
4. **Set up monorepo** structure with Turborepo
5. **Spike SoundFont loading** to understand size/performance trade-offs

### Technology Decisions to Defer

1. Real-time collaboration stack (not MVP)
2. Advanced ML transcription (start with Pitchy)
3. Custom audio processing (use libraries first)
4. Video/screen recording (not in initial scope)

### Success Metrics

**Technical:**
- Audio latency <100ms on modern devices
- App launch time <3 seconds
- Sheet music render time <500ms
- 99.9% uptime for backend

**Development:**
- Single team can maintain all platforms
- <30 minutes to set up dev environment
- CI/CD pipeline for automated deployments

---

## References & Further Reading

### Documentation
- Web Audio API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- Tone.js: https://tonejs.github.io/
- VexFlow: https://www.vexflow.com/
- React Native: https://reactnative.dev/
- Expo: https://docs.expo.dev/

### Similar Apps (Stack Research)
- Flat.io: Web-based, uses VexFlow
- MuseScore: Desktop app, C++/Qt but web version uses similar web audio stack
- Soundtrap: Spotify-owned, uses Web Audio API
- BandLab: Mobile-first, React Native

### Community Resources
- r/webdev, r/reactnative
- Web Audio Slack
- React Native Community Discord

---

**Document Status:** Complete
**Next Review Date:** Before roadmap creation
**Owner:** Project Research Agent
