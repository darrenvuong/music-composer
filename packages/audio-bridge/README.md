# Audio Bridge

Platform-agnostic audio playback for the music composer app.

## Current Status: Proof of Concept

This package provides basic note playback functionality:

| Platform | Status | Technology |
|----------|--------|------------|
| Web | ✅ Working | Tone.js PolySynth |
| iOS | 🔜 Phase 5 | Logs to console |
| Android | 🔜 Phase 5 | Logs to console |

## Quick Start

```typescript
import { initAudio, playNote } from 'audio-bridge';

// Initialize audio (call after user interaction on web)
await initAudio();

// Play middle C as a quarter note
playNote(
  { step: 'C', octave: 4 },
  { numerator: 1, denominator: 4 }
);

// Play F# with accidental
playNote(
  { step: 'F', octave: 5, alter: 1 },  // alter: 1 = sharp
  { numerator: 1, denominator: 2 },     // half note
  { tempo: 100 }                        // optional tempo
);
```

## API Reference

### `initAudio(): Promise<void>`

Initialize the audio system. **Must be called after a user interaction** (tap/click) on web browsers due to autoplay policies.

```typescript
// Call in response to user action
button.onClick = async () => {
  await initAudio();
};
```

### `playNote(pitch, duration, options?)`

Play a single note.

**Parameters:**
- `pitch: Pitch` - Note pitch with step, octave, and optional accidental
  - `step`: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  - `octave`: number (e.g., 4 for middle C)
  - `alter?`: -2 | -1 | 0 | 1 | 2 (flats/sharps)
- `duration: Duration` - Note length as fraction
  - `numerator`: number
  - `denominator`: number (e.g., 4 for quarter note)
- `options?`:
  - `tempo?: number` - BPM (default: 120)
  - `velocity?: number` - 0-1 (not yet implemented)

### `playChord(pitches, duration, options?)`

Play multiple notes simultaneously.

### `isAudioInitialized(): boolean`

Check if audio has been initialized.

### `stopAllNotes(): void`

Stop all currently playing notes.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     audio-bridge                             │
├─────────────────────────────────────────────────────────────┤
│  playNote() / playChord() / initAudio()                     │
├──────────────────┬──────────────────┬───────────────────────┤
│     Web          │      iOS         │      Android          │
│   Tone.js        │  AVAudioEngine   │      Oboe             │
│  (implemented)   │   (Phase 5)      │    (Phase 5)          │
└──────────────────┴──────────────────┴───────────────────────┘
```

## Sound Quality

The current implementation uses Tone.js's PolySynth which produces **synthesizer sounds**, not realistic piano. For production-quality piano sounds, Phase 5 will add:

- Piano soundfont samples (SF2/SFZ format)
- Tone.js Sampler for sample-based playback
- Velocity-sensitive dynamics

## Browser Compatibility

Web Audio API (via Tone.js) is supported in all modern browsers:
- Chrome 35+
- Firefox 25+
- Safari 14.1+
- Edge 79+

## Phase 5 Roadmap

The following features are planned for Phase 5 (Audio Playback Engine):

- [ ] Piano soundfont integration
- [ ] Native iOS audio via AVAudioEngine
- [ ] Native Android audio via Oboe
- [ ] MIDI output support
- [ ] Full composition playback
- [ ] Metronome
- [ ] Audio export (WAV/MP3)

## Development

```bash
# Install dependencies
pnpm install

# Type check
pnpm type-check

# Lint
pnpm lint
```

## Dependencies

- `tone` - Web Audio framework (web only)
- `react-native` - Platform detection
- `types` - Shared music types (Pitch, Duration)
