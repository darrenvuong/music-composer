# Phase 7: Creative Input Methods - Research

**Researched:** 2026-01-31
**Domain:** Audio recording, pitch detection, rhythm quantization, virtual keyboard input
**Confidence:** MEDIUM (verified with official docs where available, but some cross-platform patterns are implementation-specific)

## Summary

This phase implements three creative input methods: virtual piano keyboard, humming-to-notation transcription, and rhythm tapping. The research focused on cross-platform audio recording APIs, pitch detection algorithms, rhythm quantization approaches, and audio quality feedback mechanisms.

For web, the Web Audio API provides robust real-time audio access via `getUserMedia()` and `AnalyserNode`. For React Native/Expo, the choice depends on the need for real-time audio data access. The standard `expo-audio` library provides file-based recording, while `expo-audio-stream` or dedicated pitch detection libraries like `react-native-pitch-detector` provide streaming audio access needed for live transcription.

Pitch detection uses the McLeod Pitch Method (MPM) via the `pitchy` library for web, and TarsosDSP (Android) / Beethoven (iOS) via `react-native-pitch-detector` for native. Virtual piano keyboard uses `react-piano` for web (customizable, MIDI-number based) and a custom React Native implementation using existing `audio-bridge` infrastructure.

**Primary recommendation:** Use platform-specific pitch detection libraries (`pitchy` for web, `react-native-pitch-detector` for native), implement simple grid-based rhythm quantization in shared TypeScript, and build the piano keyboard from scratch to integrate with the existing audio-bridge playback system.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| pitchy | ^4.x | Web pitch detection | Fast, accurate McLeod Pitch Method, pure JS, no dependencies |
| react-native-pitch-detector | ^0.1.6 | Native pitch detection | Uses proven TarsosDSP (Android) and Beethoven (iOS) libraries |
| expo-audio | SDK 54 | Audio recording (mobile) | Official Expo library, managed workflow compatible |
| Web Audio API | Native | Audio capture (web) | Browser standard, no library needed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| expo-audio-stream | ^1.x | Real-time audio streaming | If expo-audio recording latency is too high for UX |
| react-piano | ^3.x | Reference implementation | For design patterns only; implement custom for control |
| react-native-permissions | ^3.x | Permission handling | Required by react-native-pitch-detector |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| pitchy | pitchfinder | Multiple algorithms available but pitchy is faster for real-time |
| react-native-pitch-detector | @siteed/react-native-essentia | More features but heavier; no web support |
| expo-audio | expo-av | expo-av is older API; expo-audio is recommended for new projects |

**Installation:**
```bash
# Web (apps/web)
npm install pitchy

# Mobile (apps/mobile)
npx expo install expo-audio
npm install react-native-pitch-detector react-native-permissions
```

## Architecture Patterns

### Recommended Project Structure
```
packages/
  creative-input/           # New shared package
    src/
      index.ts
      pitch/
        pitchToNote.ts      # Convert Hz to Pitch (shared logic)
        pitchBuffer.ts      # Sliding window for smoothing
      rhythm/
        rhythmQuantizer.ts  # Tap timing to Duration
        tapTracker.ts       # Track tap events, calculate BPM
      quality/
        audioQuality.ts     # SNR estimation, quality feedback
      types.ts

apps/web/src/
  components/
    creative/
      PianoKeyboard.tsx     # Virtual piano (web)
      PianoKeyboard.css
      HummingRecorder.tsx   # Recording + transcription UI
      HummingReview.tsx     # Review/edit detected notes
      RhythmTapper.tsx      # Tap input UI
  hooks/
    usePitchDetection.ts    # Web Audio + pitchy hook
    useRhythmTap.ts         # Tap tracking hook
    useAudioQuality.ts      # SNR monitoring hook

apps/mobile/
  components/
    creative/
      PianoKeyboard.tsx     # Virtual piano (RN)
      HummingRecorder.tsx   # Recording + transcription UI
      HummingReview.tsx     # Review/edit detected notes
      RhythmTapper.tsx      # Tap input UI
  hooks/
    usePitchDetection.ts    # react-native-pitch-detector hook
    useRhythmTap.ts         # Tap tracking hook
```

### Pattern 1: Pitch Detection Pipeline
**What:** Real-time audio -> pitch Hz -> musical note conversion
**When to use:** Humming/singing input
**Example:**
```typescript
// packages/creative-input/src/pitch/pitchToNote.ts

import type { Pitch } from 'types';

const A4_FREQUENCY = 440;
const A4_MIDI = 69;
const NOTE_NAMES: Array<Pitch['step']> = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];
const NOTE_ALTERS: Array<-1 | 0> = [0, -1, 0, -1, 0, 0, -1, 0, -1, 0, -1, 0]; // C, Db, D, Eb, ...

/**
 * Convert frequency in Hz to musical Pitch.
 * Returns null if frequency is outside playable range or invalid.
 */
export function frequencyToPitch(frequencyHz: number, clarityThreshold = 0.9): Pitch | null {
  if (frequencyHz <= 0 || !isFinite(frequencyHz)) return null;

  // Calculate MIDI note number (can be fractional)
  const midiNote = 12 * Math.log2(frequencyHz / A4_FREQUENCY) + A4_MIDI;

  // Round to nearest semitone
  const roundedMidi = Math.round(midiNote);

  // Check if within reasonable vocal range (C2 to C6)
  if (roundedMidi < 36 || roundedMidi > 84) return null;

  // Convert to pitch
  const noteIndex = ((roundedMidi % 12) + 12) % 12;
  const octave = Math.floor(roundedMidi / 12) - 1;

  return {
    step: NOTE_NAMES[noteIndex],
    octave,
    alter: NOTE_ALTERS[noteIndex] || undefined,
  };
}

/**
 * Calculate cents deviation from nearest note.
 * Useful for showing tuning feedback to user.
 */
export function getCentsDeviation(frequencyHz: number): number {
  if (frequencyHz <= 0) return 0;
  const midiNote = 12 * Math.log2(frequencyHz / A4_FREQUENCY) + A4_MIDI;
  const roundedMidi = Math.round(midiNote);
  return Math.round((midiNote - roundedMidi) * 100);
}
```

### Pattern 2: Rhythm Quantization
**What:** Convert tap timings to note durations on a rhythmic grid
**When to use:** Rhythm tapping input
**Example:**
```typescript
// packages/creative-input/src/rhythm/rhythmQuantizer.ts

import type { Duration } from 'types';

// Standard note durations as fractions of a beat
const DURATION_GRID: Array<{ duration: Duration; beatsValue: number }> = [
  { duration: { numerator: 1, denominator: 1 }, beatsValue: 4 },      // whole
  { duration: { numerator: 1, denominator: 2 }, beatsValue: 2 },      // half
  { duration: { numerator: 3, denominator: 8 }, beatsValue: 1.5 },    // dotted quarter
  { duration: { numerator: 1, denominator: 4 }, beatsValue: 1 },      // quarter
  { duration: { numerator: 3, denominator: 16 }, beatsValue: 0.75 },  // dotted eighth
  { duration: { numerator: 1, denominator: 8 }, beatsValue: 0.5 },    // eighth
  { duration: { numerator: 1, denominator: 16 }, beatsValue: 0.25 },  // sixteenth
];

/**
 * Quantize a duration in beats to the nearest standard note duration.
 */
export function quantizeDuration(beatsValue: number, minDuration: Duration = { numerator: 1, denominator: 16 }): Duration {
  const minBeats = minDuration.numerator / minDuration.denominator * 4; // Convert to beats

  // Filter to allowed durations
  const allowedDurations = DURATION_GRID.filter(d => d.beatsValue >= minBeats);

  // Find closest match
  let closest = allowedDurations[0];
  let minDiff = Math.abs(beatsValue - closest.beatsValue);

  for (const d of allowedDurations) {
    const diff = Math.abs(beatsValue - d.beatsValue);
    if (diff < minDiff) {
      minDiff = diff;
      closest = d;
    }
  }

  return closest.duration;
}

/**
 * Convert tap intervals to note durations given a BPM.
 */
export function tapsToRhythm(
  tapTimestampsMs: number[],
  bpm: number,
  minDuration: Duration = { numerator: 1, denominator: 16 }
): Duration[] {
  if (tapTimestampsMs.length < 2) return [];

  const msPerBeat = 60000 / bpm;
  const durations: Duration[] = [];

  for (let i = 1; i < tapTimestampsMs.length; i++) {
    const intervalMs = tapTimestampsMs[i] - tapTimestampsMs[i - 1];
    const beatsValue = intervalMs / msPerBeat;
    durations.push(quantizeDuration(beatsValue, minDuration));
  }

  return durations;
}
```

### Pattern 3: Web Audio Pitch Detection Hook
**What:** React hook for real-time pitch detection using Web Audio API + pitchy
**When to use:** Web humming input
**Example:**
```typescript
// apps/web/src/hooks/usePitchDetection.ts

import { useState, useCallback, useRef, useEffect } from 'react';
import { PitchDetector } from 'pitchy';
import { frequencyToPitch, getCentsDeviation } from 'creative-input';
import type { Pitch } from 'types';

interface PitchDetectionResult {
  pitch: Pitch | null;
  frequency: number;
  clarity: number;
  centsDeviation: number;
}

interface UsePitchDetectionOptions {
  clarityThreshold?: number;  // 0-1, minimum clarity to accept pitch
  bufferSize?: number;        // FFT size (power of 2)
  smoothingCount?: number;    // Number of consistent readings before accepting
}

export function usePitchDetection(options: UsePitchDetectionOptions = {}) {
  const {
    clarityThreshold = 0.9,
    bufferSize = 2048,
    smoothingCount = 3,
  } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [result, setResult] = useState<PitchDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioQuality, setAudioQuality] = useState<'good' | 'poor' | 'unknown'>('unknown');

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const detectorRef = useRef<ReturnType<typeof PitchDetector.forFloat32Array> | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const recentPitchesRef = useRef<number[]>([]);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = bufferSize;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      sourceRef.current = source;
      detectorRef.current = PitchDetector.forFloat32Array(analyser.fftSize);

      setIsRecording(true);
      setError(null);

      // Start detection loop
      detectPitch();
    } catch (err) {
      setError('Microphone access denied');
    }
  }, [bufferSize]);

  const detectPitch = useCallback(() => {
    if (!analyserRef.current || !detectorRef.current || !audioContextRef.current) return;

    const dataArray = new Float32Array(analyserRef.current.fftSize);
    analyserRef.current.getFloatTimeDomainData(dataArray);

    const [frequency, clarity] = detectorRef.current.findPitch(
      dataArray,
      audioContextRef.current.sampleRate
    );

    // Estimate audio quality from RMS
    const rms = Math.sqrt(dataArray.reduce((sum, v) => sum + v * v, 0) / dataArray.length);
    const dbLevel = 20 * Math.log10(rms + 1e-10);
    setAudioQuality(dbLevel > -40 ? 'good' : 'poor');

    if (clarity >= clarityThreshold && frequency > 0) {
      // Smoothing: require consistent readings
      recentPitchesRef.current.push(frequency);
      if (recentPitchesRef.current.length > smoothingCount) {
        recentPitchesRef.current.shift();
      }

      // Check if readings are consistent (within 1 semitone)
      if (recentPitchesRef.current.length >= smoothingCount) {
        const avg = recentPitchesRef.current.reduce((a, b) => a + b) / recentPitchesRef.current.length;
        const allClose = recentPitchesRef.current.every(f => Math.abs(12 * Math.log2(f / avg)) < 0.5);

        if (allClose) {
          setResult({
            pitch: frequencyToPitch(avg),
            frequency: avg,
            clarity,
            centsDeviation: getCentsDeviation(avg),
          });
        }
      }
    } else {
      recentPitchesRef.current = [];
      setResult(null);
    }

    animationFrameRef.current = requestAnimationFrame(detectPitch);
  }, [clarityThreshold, smoothingCount]);

  const stopRecording = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    setIsRecording(false);
    setResult(null);
    recentPitchesRef.current = [];
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  return {
    isRecording,
    result,
    error,
    audioQuality,
    startRecording,
    stopRecording,
  };
}
```

### Pattern 4: Audio Quality Detection
**What:** Estimate SNR and provide user feedback when quality is too low
**When to use:** Before/during humming recording
**Example:**
```typescript
// packages/creative-input/src/quality/audioQuality.ts

export interface AudioQualityResult {
  snrDb: number;
  rmsDb: number;
  rating: 'excellent' | 'good' | 'acceptable' | 'poor' | 'very-poor';
  message: string;
}

// SNR thresholds based on research
const SNR_THRESHOLDS = {
  excellent: 18,
  good: 15,
  acceptable: 10,
  poor: 5,
};

export function estimateAudioQuality(
  signalRms: number,
  noiseFloorRms: number
): AudioQualityResult {
  const signalPower = signalRms * signalRms;
  const noisePower = noiseFloorRms * noiseFloorRms + 1e-10; // Avoid division by zero

  const snrDb = 10 * Math.log10(signalPower / noisePower);
  const rmsDb = 20 * Math.log10(signalRms + 1e-10);

  let rating: AudioQualityResult['rating'];
  let message: string;

  if (snrDb >= SNR_THRESHOLDS.excellent) {
    rating = 'excellent';
    message = 'Audio quality is excellent';
  } else if (snrDb >= SNR_THRESHOLDS.good) {
    rating = 'good';
    message = 'Audio quality is good';
  } else if (snrDb >= SNR_THRESHOLDS.acceptable) {
    rating = 'acceptable';
    message = 'Audio quality is acceptable';
  } else if (snrDb >= SNR_THRESHOLDS.poor) {
    rating = 'poor';
    message = 'Audio quality is poor. Try moving to a quieter location.';
  } else {
    rating = 'very-poor';
    message = 'Audio quality is too low for accurate transcription. Please reduce background noise.';
  }

  return { snrDb, rmsDb, rating, message };
}

/**
 * Check if audio quality is sufficient for transcription.
 */
export function isQualitySufficient(quality: AudioQualityResult): boolean {
  return quality.rating !== 'poor' && quality.rating !== 'very-poor';
}
```

### Anti-Patterns to Avoid
- **Processing audio on main thread:** Always use Web Workers or native threads for heavy audio processing
- **Ignoring clarity scores:** Low clarity readings from pitch detection are noise, not pitch - filter them out
- **No smoothing:** Single frame pitch detection is noisy; require multiple consistent readings
- **Hardcoded frequencies:** Use relative pitch (MIDI numbers, semitones) not absolute Hz comparisons
- **Synchronous file I/O for audio:** Always use async streaming APIs for real-time feel

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pitch detection algorithm | YIN or autocorrelation from scratch | pitchy, react-native-pitch-detector | Edge cases (harmonics, octave errors) are complex; tested libraries handle them |
| Audio format conversion | Manual PCM/WAV encoding | expo-audio file output, Web Audio API | Platform-specific nuances, codec handling |
| Microphone permissions | Custom permission dialogs | expo-permissions, react-native-permissions | Platform guidelines, edge cases (denied, restricted) |
| MIDI number mapping | Lookup tables | Calculate: `12 * log2(f/440) + 69` | Math is simple and correct; tables can have errors |

**Key insight:** Pitch detection algorithms have decades of research. The McLeod Pitch Method and TarsosDSP YIN algorithm handle harmonics, noise, and edge cases that naive implementations miss.

## Common Pitfalls

### Pitfall 1: Octave Errors in Pitch Detection
**What goes wrong:** Detected pitch is one octave off (double or half the correct frequency)
**Why it happens:** Humming produces strong harmonics; algorithm may lock onto harmonic instead of fundamental
**How to avoid:**
- Use proven algorithms (MPM in pitchy, YIN in TarsosDSP)
- Add pitch tracking with hysteresis (don't jump octaves unless sustained)
- Constrain to vocal range (C2-C6 for humming)
**Warning signs:** Pitch jumps by exactly 12 semitones mid-phrase

### Pitfall 2: Microphone Permission Timing (Mobile)
**What goes wrong:** Permission request fails silently or app crashes
**Why it happens:** Permission requested before app is fully initialized or during background state
**How to avoid:**
- Request permission only on explicit user action (button tap)
- Check permission status before starting recording
- Handle all permission states (granted, denied, restricted, never_ask_again)
**Warning signs:** Works in development but fails in production builds

### Pitfall 3: Audio Context Suspension (Web)
**What goes wrong:** No audio captured, pitch detection returns null
**Why it happens:** Browsers suspend AudioContext until user gesture
**How to avoid:**
- Create AudioContext inside click/tap handler
- Call `audioContext.resume()` after creation
- Show clear UI indicating user must interact first
**Warning signs:** Works after refresh but not on initial load

### Pitfall 4: Rhythm Quantization Edge Cases
**What goes wrong:** Fast passages become unreadable or wrong rhythms
**Why it happens:** User taps faster than minimum note duration, or timing is inconsistent
**How to avoid:**
- Set minimum note duration based on current BPM
- Allow user to set quantization strength (strict vs loose)
- Show preview before committing to score
**Warning signs:** Many consecutive sixteenth notes when user intended eighths

### Pitfall 5: React Native Audio Latency
**What goes wrong:** Noticeable delay between humming and displayed pitch
**Why it happens:** Audio processing pipeline adds latency; JS bridge adds more
**How to avoid:**
- Use native pitch detection (react-native-pitch-detector) not JS processing
- Set appropriate buffer sizes (smaller = less latency, more CPU)
- Show visual feedback even if note commitment is delayed
**Warning signs:** User perceives delay > 100ms between sound and visual response

## Code Examples

Verified patterns from official sources:

### React Native Pitch Detector Usage
```typescript
// Source: https://1fabiopereira.github.io/react-native-pitch-detector/docs/usage
import { PitchDetector } from 'react-native-pitch-detector';

// Start recording
await PitchDetector.start();

// Add listener for pitch events
PitchDetector.addListener((data) => {
  // data: { frequency: 440.14782, tone: "C#" }
  console.log(`Detected: ${data.tone} at ${data.frequency} Hz`);
});

// Check if recording
const recording = await PitchDetector.isRecording();

// Stop recording
await PitchDetector.stop();

// Remove listener
PitchDetector.removeListener();
```

### Pitchy Web Usage
```typescript
// Source: https://github.com/ianprime0509/pitchy
import { PitchDetector } from 'pitchy';

// Create detector for Float32Array input
const detector = PitchDetector.forFloat32Array(2048);

// Find pitch from audio buffer
// input: Float32Array of audio samples
// sampleRate: number (e.g., 44100)
const [pitch, clarity] = detector.findPitch(input, sampleRate);
// pitch: frequency in Hz
// clarity: 0-1, confidence measure
```

### Expo Audio Recording
```typescript
// Source: https://docs.expo.dev/versions/latest/sdk/audio/
import { useAudioRecorder, RecordingPresets } from 'expo-audio';

function HummingRecorder() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const startRecording = async () => {
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const stopRecording = async () => {
    await recorder.stop();
    // Recorded file available at recorder.uri
    console.log('Recording saved to:', recorder.uri);
  };

  return (/* UI */);
}
```

### React Piano Event Handling
```typescript
// Source: https://github.com/kevinsqi/react-piano
import { Piano, MidiNumbers } from 'react-piano';
import 'react-piano/dist/styles.css';

function VirtualPiano({ onNotePlay }) {
  return (
    <Piano
      noteRange={{ first: MidiNumbers.fromNote('c3'), last: MidiNumbers.fromNote('c5') }}
      playNote={(midiNumber) => {
        // Convert MIDI number to Pitch and play
        onNotePlay(midiNumberToPitch(midiNumber));
      }}
      stopNote={(midiNumber) => {
        // Optional: handle note release
      }}
      width={600}
    />
  );
}

function midiNumberToPitch(midi: number): Pitch {
  const noteNames = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];
  const alters = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  return {
    step: noteNames[midi % 12] as Pitch['step'],
    octave: Math.floor(midi / 12) - 1,
    alter: alters[midi % 12] || undefined,
  };
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| expo-av for recording | expo-audio | Expo SDK 51+ (2024) | Simpler API, better hooks integration |
| Manual pitch detection | ML-based (Basic Pitch) | 2022 | More accurate, handles polyphony, but requires server |
| Autocorrelation | McLeod Pitch Method | 2005+ paper, 2020s adoption | Better accuracy for real-time applications |
| File-based audio processing | Streaming audio | 2023+ | Lower latency, better UX for live feedback |

**Deprecated/outdated:**
- expo-av for new projects (use expo-audio instead)
- Synchronous file recording workflows (use streaming for real-time input)

## Open Questions

Things that couldn't be fully resolved:

1. **Polyphonic humming detection**
   - What we know: Basic Pitch can detect polyphonic audio but requires server processing
   - What's unclear: Is on-device polyphonic detection feasible for mobile?
   - Recommendation: Start with monophonic (single note at a time) for v1; accept limitation

2. **Optimal buffer size for mobile pitch detection**
   - What we know: react-native-pitch-detector uses 4096 default buffer
   - What's unclear: Best tradeoff between latency and accuracy on various devices
   - Recommendation: Use library defaults; allow advanced users to configure

3. **Cross-platform pitch detection consistency**
   - What we know: Web uses pitchy (McLeod), native uses TarsosDSP/Beethoven (YIN)
   - What's unclear: Will results be identical? Different algorithms may give slightly different pitches
   - Recommendation: Both round to nearest semitone; differences should be inaudible

4. **expo-audio-stream vs react-native-pitch-detector**
   - What we know: expo-audio-stream provides raw audio; react-native-pitch-detector does detection
   - What's unclear: Is combining expo-audio-stream + JS pitchy faster than native detection?
   - Recommendation: Use react-native-pitch-detector for simplicity; native detection is faster

## Sources

### Primary (HIGH confidence)
- Expo Audio documentation - https://docs.expo.dev/versions/latest/sdk/audio/
- react-native-pitch-detector docs - https://1fabiopereira.github.io/react-native-pitch-detector/docs/usage
- pitchy GitHub - https://github.com/ianprime0509/pitchy
- react-piano GitHub - https://github.com/kevinsqi/react-piano
- Web Audio API MDN - Standard browser documentation

### Secondary (MEDIUM confidence)
- expo-audio-stream GitHub - https://github.com/mykin-ai/expo-audio-stream (API verified)
- Microphone quality evaluation approach - https://github.com/AmirMahdyJebreily/Microphone-quality-evaloution (SNR thresholds)
- Spotify Basic Pitch - https://basicpitch.spotify.com/about (architecture reference)

### Tertiary (LOW confidence)
- Rhythm quantization academic papers - General approaches, not specific implementations
- Web Audio SNR article - https://dev.to/rijultp/why-signal-to-noise-ratio-matters-when-building-audio-features-on-the-web-3oi7

## Metadata

**Confidence breakdown:**
- Standard stack: MEDIUM - Libraries verified but versions may need updating
- Architecture: HIGH - Based on existing codebase patterns and official docs
- Pitch detection: HIGH - Core libraries well-documented
- Rhythm quantization: MEDIUM - Academic approaches; implementation details TBD
- Audio quality: MEDIUM - Thresholds from single source, may need tuning

**Research date:** 2026-01-31
**Valid until:** ~60 days (stable domain, but Expo SDK updates may affect expo-audio)
