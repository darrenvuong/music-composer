# Phase 9: Quality Improvements - Research

**Researched:** 2026-02-05
**Domain:** Audio Quality, Pitch Detection, Export Systems, QA Processes
**Confidence:** MEDIUM (multi-domain phase with some LOW confidence areas)

## Summary

Phase 9 focuses on polishing existing features to professional-grade quality. The research covers five key domains: (1) pitch detection accuracy for humming input, (2) audio export quality including velocity curves and backend reverb, (3) PDF export font issues, (4) sound library quality alternatives, and (5) systematic QA processes.

The primary technical challenge is the humming pitch detection, which currently uses the `pitchy` library implementing the McLeod Pitch Method. The detected pitches not matching well indicates potential issues with clarity thresholds, FFT size, or the pitch buffer stability requirements. The codebase uses a PitchBuffer that requires multiple consistent readings before reporting a stable pitch, which may be too aggressive for real-time humming input.

For audio quality, the backend audio export lacks reverb processing (frontend has reverb, backend sounds "dry") and uses linear velocity mapping. Adding convolution reverb and non-linear velocity curves will bring export quality closer to live playback. The GM (MusyngKite) soundfont quality concern is addressable through better soundfont alternatives or prioritizing VCSL instruments.

**Primary recommendation:** Investigate pitch detection parameters empirically using a controlled test environment before implementing code changes. For audio quality, implement velocity curves and backend reverb using existing Web Audio API patterns from the frontend.

## Standard Stack

The established libraries/tools for this domain:

### Core (Already in Codebase)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| pitchy | ^4.x | Real-time pitch detection | McLeod Pitch Method, good balance of speed/accuracy |
| smplr | ^0.16.4 | Soundfont loading/playback | Already used, supports Versilian (VCSL) for better quality |
| jsPDF | ^2.5.x | PDF generation | Standard for browser PDF creation |
| svg2pdf.js | ^2.x | SVG to PDF conversion | Works with jsPDF for sheet music export |

### Audio Processing (May Need for Backend Reverb)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| node-web-audio-api | ^0.14.x | Web Audio API for Node.js | Backend reverb processing |
| fluent-ffmpeg | ^2.x | Audio processing wrapper | Alternative for backend reverb via ffmpeg filters |

### Testing/QA
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest | ^1.x | Test runner | Already in codebase for regression tests |
| playwright | ^1.x | E2E testing | Could use for systematic QA pass |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| pitchy | ml5.js CREPE | ML-based, more accurate for vocals but heavier |
| fluent-ffmpeg | sox | Direct CLI, less Node integration |
| MusyngKite (GM) | Timbres of Heaven | Higher quality but larger file size |

## Architecture Patterns

### Recommended Structure for Quality Improvements

```
packages/
  creative-input/src/
    pitch/
      pitchToNote.ts      # Existing - may need tuning
      pitchBuffer.ts      # Existing - may need adjustment
  audio-bridge/src/
    notePlayer.web.ts     # Existing reverb - reference for backend
  audio-renderer/src/
    reverb/               # NEW - backend reverb processing
      impulseResponse.ts  # Generate/load impulse response
      convolver.ts        # Apply convolution reverb
    velocityCurve.ts      # NEW - non-linear velocity mapping
  pdf-exporter/src/
    fonts/                # NEW - embedded fonts for reliability
      registerFonts.ts    # Font registration utilities

.planning/phases/09-quality-improvements/
  BUGS.md                 # Structured bug tracking
  QA-CHECKLIST.md         # Systematic testing checklist
```

### Pattern 1: Velocity Curve Mapping

**What:** Transform linear MIDI velocity (0-127) to non-linear amplitude
**When to use:** Audio rendering (both frontend playback and backend export)
**Example:**
```typescript
// Source: Research on MIDI velocity interpretation (see Sources)
// The MIDI spec suggests exponential, but x-squared is empirically common

type VelocityCurve = 'linear' | 'square' | 'logarithmic' | 'exponential';

/**
 * Apply velocity curve transformation.
 * @param velocity - Linear velocity 0-127
 * @param curve - Curve type (default: 'square' for musical feel)
 * @returns Transformed velocity 0-127
 */
function applyVelocityCurve(velocity: number, curve: VelocityCurve = 'square'): number {
  const normalized = velocity / 127; // 0-1

  let transformed: number;
  switch (curve) {
    case 'linear':
      transformed = normalized;
      break;
    case 'square':
      // x^2 - commonly used, feels musical
      transformed = normalized * normalized;
      break;
    case 'logarithmic':
      // Subtle compression at high velocities
      transformed = Math.log10(1 + 9 * normalized) / Math.log10(10);
      break;
    case 'exponential':
      // More dramatic response, less sensitive at low velocities
      transformed = (Math.exp(normalized * 3) - 1) / (Math.exp(3) - 1);
      break;
  }

  return Math.round(transformed * 127);
}
```

### Pattern 2: Convolution Reverb for Backend Export

**What:** Apply room reverb to exported audio using convolution
**When to use:** Backend audio rendering (sfizz/fluidsynth output currently has no reverb)
**Example:**
```typescript
// Source: MDN Web Audio API ConvolverNode documentation
// Reference: Existing frontend reverb in notePlayer.web.ts

/**
 * Generate a synthetic impulse response for room reverb.
 * Same algorithm as frontend for consistency.
 */
function createReverbImpulse(
  sampleRate: number,
  duration: number = 2.0,
  decay: number = 2.0
): Float32Array {
  const length = sampleRate * duration;
  const impulse = new Float32Array(length * 2); // Stereo

  for (let i = 0; i < length; i++) {
    const envelope = Math.exp(-i / (sampleRate * decay / 3));
    // Left channel
    impulse[i * 2] = (Math.random() * 2 - 1) * envelope;
    // Right channel
    impulse[i * 2 + 1] = (Math.random() * 2 - 1) * envelope;
  }

  return impulse;
}

/**
 * Apply reverb to WAV buffer using ffmpeg (alternative approach).
 * Uses areverbgen filter for convolution-style reverb.
 */
async function applyReverbWithFfmpeg(
  wavBuffer: Buffer,
  wetMix: number = 0.15
): Promise<Buffer> {
  // ffmpeg -i input.wav -af "aecho=0.8:0.9:1000:0.3" output.wav
  // Or use afir filter with impulse response file
}
```

### Pattern 3: Pitch Detection Tuning

**What:** Optimize pitchy parameters for vocal humming detection
**When to use:** usePitchDetection hook in web app
**Example:**
```typescript
// Source: Existing usePitchDetection.ts, pitchy documentation

// Current settings (may need adjustment)
const FFT_SIZE = 2048;
const CLARITY_THRESHOLD = 0.8;  // Was 0.9, lowered for better detection
const BUFFER_SIZE = 3;          // Reduced from 5 for faster response
const STABILITY_THRESHOLD = 1.0; // Semitone variance allowed

// Potential improvements to investigate:
// 1. Larger FFT_SIZE (4096) for better low-frequency resolution
// 2. Lower CLARITY_THRESHOLD (0.6-0.7) for humming
// 3. Adjust STABILITY_THRESHOLD based on actual humming variance
// 4. Add median filtering to smooth outliers
// 5. Use pitch change rate to filter transients

interface PitchDetectionTuning {
  fftSize: number;
  clarityThreshold: number;
  stabilityBufferSize: number;
  semitoneVariance: number;
  useMedianFilter: boolean;
}
```

### Anti-Patterns to Avoid
- **Hardcoding velocity curves:** Use configurable curve types, not hardcoded formulas
- **Synchronous reverb processing:** Always process audio asynchronously
- **Blind pitch threshold adjustment:** Test empirically with actual humming samples
- **Ignoring font embedding:** PDF fonts must be embedded, not referenced by name

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pitch detection algorithm | Custom autocorrelation | pitchy library | McLeod Pitch Method well-implemented |
| Reverb impulse responses | Simple echo/delay | Convolution with proper IR | Real room acoustics require proper impulse |
| PDF font handling | CSS font-face references | jsPDF addFont() with base64 | Browsers don't embed web fonts in PDF |
| Velocity curve math | Custom sigmoid functions | Standard x^2 or documented curves | Well-researched in MIDI community |
| Audio artifact detection | Manual listening | Automated clipping detection | Math on audio samples catches more issues |

**Key insight:** Audio and music domains have extensive prior research. The "obvious" solution is often wrong due to perceptual factors. Use researched approaches.

## Common Pitfalls

### Pitfall 1: Clarity Threshold Too High for Humming
**What goes wrong:** Pitchy returns no pitches or intermittent pitches during humming
**Why it happens:** Humming has lower clarity than instrumental tones; threshold tuned for cleaner signals
**How to avoid:**
- Lower clarityThreshold to 0.6-0.7 for humming mode
- Test with actual humming, not pure tones
- Add a "humming mode" with relaxed thresholds
**Warning signs:** Pitches detected sporadically, long gaps between detections

### Pitfall 2: FFT Size Wrong for Vocal Range
**What goes wrong:** Poor low-frequency resolution causes octave errors
**Why it happens:** Small FFT (1024) has ~40Hz bin resolution, humming may be 100-400Hz
**How to avoid:**
- Use FFT_SIZE of 2048-4096 for vocal pitch detection
- Consider sample rate: 44100Hz with 2048 FFT = ~21Hz resolution
**Warning signs:** Detected pitches are octave above/below actual pitch

### Pitfall 3: Backend Reverb Not Matching Frontend
**What goes wrong:** Exported audio sounds different from preview playback
**Why it happens:** Different reverb algorithms or parameters between frontend/backend
**How to avoid:**
- Use same impulse response generation algorithm
- Match wet/dry mix (frontend uses 0.15 / 85% dry)
- Test A/B comparison between preview and export
**Warning signs:** User complaints about export sounding "different"

### Pitfall 4: PDF Font Lookup Failure
**What goes wrong:** PDF shows missing character boxes or wrong font
**Why it happens:** svg2pdf.js tries to use font by name, not embedded
**How to avoid:**
- Add fonts to jsPDF using addFont() before svg2pdf()
- Use base64-encoded font files
- Stick to common fonts (Helvetica, Times) or embed custom
**Warning signs:** Console errors about "font not found", missing glyphs in PDF

### Pitfall 5: Velocity Curve Feels Unnatural
**What goes wrong:** Dynamics don't respond as expected to input velocity
**Why it happens:** Using mathematically "correct" curve that doesn't match musical expectation
**How to avoid:**
- Start with x^2 curve (empirically common in synthesizers)
- Test with actual MIDI input from different sources
- Provide curve options (linear, musical, compressed)
**Warning signs:** Soft notes too quiet, loud notes too harsh

### Pitfall 6: QA Pass Misses Edge Cases
**What goes wrong:** Systematic QA finds obvious bugs but misses complex scenarios
**Why it happens:** Testing happy path only, not edge cases
**How to avoid:**
- Test with complex multi-instrument MIDI files
- Test export with special characters in titles
- Test with very short and very long compositions
- Test pause/resume mid-composition
**Warning signs:** User reports bugs not caught in QA

## Code Examples

Verified patterns from official sources:

### Pitch Detection with Lower Clarity Threshold
```typescript
// Source: Existing usePitchDetection.ts + pitchy documentation
// Adjusted for humming detection

const HUMMING_CONFIG = {
  fftSize: 4096,           // Increased for better low-freq resolution
  clarityThreshold: 0.65,  // Lowered for humming (was 0.8)
  bufferSize: 2,           // Reduced for responsiveness
  semitoneThreshold: 1.5,  // Increased for natural humming variance
};

function analyzePitchForHumming() {
  analyser.fftSize = HUMMING_CONFIG.fftSize;
  const dataArray = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(dataArray);

  const [frequency, clarity] = detector.findPitch(dataArray, sampleRate);

  // More permissive clarity for humming
  if (clarity >= HUMMING_CONFIG.clarityThreshold) {
    // Process pitch...
  }
}
```

### jsPDF Font Registration
```typescript
// Source: jsPDF documentation, svg2pdf.js issues
// Fix for font lookup errors

import { jsPDF } from 'jspdf';

// Font must be added BEFORE svg2pdf conversion
function registerFonts(doc: jsPDF) {
  // For standard fonts, no action needed (built-in)
  // For custom fonts:
  // doc.addFileToVFS('CustomFont.ttf', base64EncodedFont);
  // doc.addFont('CustomFont.ttf', 'CustomFont', 'normal');

  // Ensure Helvetica is set for SVG text
  doc.setFont('helvetica', 'normal');
}

async function exportToPdf(svgElement: SVGElement) {
  const doc = new jsPDF();
  registerFonts(doc);

  // Now svg2pdf can find the fonts
  await doc.svg(svgElement, { x: 0, y: 0, width: 100, height: 100 });
  return doc.output('blob');
}
```

### Structured Bug Tracking Format
```markdown
# BUGS.md

## Template
### Bug #{N}: {Title}
**Severity:** Critical | High | Medium | Low
**Status:** Open | In Progress | Fixed | Won't Fix
**Found:** {date}
**Fixed:** {date} | N/A

**Steps to Reproduce:**
1. ...
2. ...

**Expected:** ...
**Actual:** ...

**Root Cause:** (filled when understood)
**Fix:** (filled when fixed)
**Regression Test:** (test that prevents recurrence)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Fixed velocity ranges | Adaptive percentile mapping | Codebase has both | Better dynamics from varied MIDI sources |
| Browser font references in PDF | Embedded fonts | 2022+ | Reliable PDF rendering |
| YIN pitch detection | McLeod Pitch Method (pitchy) | 2019+ | Better balance of speed/accuracy |
| SF2 soundfonts | SFZ/VCSL high-quality samples | 2020+ | Higher fidelity, CC0 licensing |

**Deprecated/outdated:**
- soundfont-player library (use smplr instead)
- HTML5 Audio for low-latency (use Web Audio API)
- Inline CSS fonts in SVG for PDF (embed in jsPDF)

## Sound Library Quality Options

Based on context decision to investigate GM soundfont alternatives:

### Current: MusyngKite (GM)
- Source: smplr default General MIDI soundfont
- Quality: Acceptable but noticeably worse than VCSL
- Size: ~2-5MB per instrument
- Use case: Testing, quick loading

### Alternative 1: Timbres of Heaven
- Source: https://midination.com/soundfonts/
- Quality: "Generally considered one of the best GM-compatible soundfonts"
- Size: 100-300MB total (sweet spot for quality/performance)
- Consideration: Would require hosting or bundling

### Alternative 2: Prioritize VCSL
- Source: Already in smplr as Versilian
- Quality: High, CC0 licensed
- Limitation: Not all GM instruments available
- Approach: Use VCSL where available, GM only for missing instruments

### Recommendation
1. First, audit which instruments are using GM vs VCSL
2. Expand VCSL coverage for commonly-used instruments
3. Consider Timbres of Heaven as GM replacement if needed
4. Relegate current GM to testing/fallback only

## MIDI Test Files for QA

Resources for complex multi-instrument MIDI files:

### Recommended Sources
1. **MIDIWorld Test Files** - Specific test MIDI files: https://www.midiworld.com/files/1464/
2. **mfiles.co.uk Classical** - Orchestral arrangements with multiple instruments
3. **BitMidi** - Large archive (113K+ files) for variety testing

### Test Scenarios
- Multi-track orchestral (strings + brass + woodwinds)
- Piano with wide dynamic range (ppp to fff)
- Complex rhythms (tuplets, polyrhythms)
- Key/time signature changes mid-piece
- Pedal markings (sustain, sostenuto)

## Open Questions

Things that couldn't be fully resolved:

1. **Optimal pitchy parameters for humming**
   - What we know: Current 0.8 clarity threshold may be too high
   - What's unclear: Exact optimal values without empirical testing
   - Recommendation: Create test environment to iterate on parameters

2. **Backend reverb implementation approach**
   - What we know: Frontend uses Web Audio API convolver
   - What's unclear: Best approach for Node.js backend (node-web-audio-api vs ffmpeg)
   - Recommendation: Try node-web-audio-api first for code consistency

3. **MP3 export CORS/backend connectivity**
   - What we know: Error reported in UAT, categorized as "backend connectivity"
   - What's unclear: Specific error details, whether it's CORS config or server availability
   - Recommendation: Debug with network inspector to identify actual error

4. **Timbres of Heaven integration effort**
   - What we know: Better quality than MusyngKite
   - What's unclear: Integration effort with smplr, hosting requirements
   - Recommendation: Investigate if smplr supports custom soundfont URLs

## Sources

### Primary (HIGH confidence)
- pitchy GitHub repository - McLeod Pitch Method implementation
- MDN Web Audio API documentation - ConvolverNode, baseLatency
- jsPDF/svg2pdf.js GitHub issues - Font handling patterns
- Existing codebase: usePitchDetection.ts, notePlayer.web.ts, PdfExporter.ts

### Secondary (MEDIUM confidence)
- [CMU Research on MIDI Velocity Interpretation](https://www.cs.cmu.edu/~rbd/papers/velocity-icmc2006.pdf) - x^2 curve finding
- [Web Audio API Performance Notes](https://padenot.github.io/web-audio-perf/) - Latency optimization
- [Convolution Reverb Article](https://itnext.io/convolution-reverb-and-web-audio-api-8ee65108f4ae) - IR generation
- [MIDINation Best SoundFonts 2026](https://midination.com/posts/best-free-general-midi-soundfonts-2026) - GM alternatives

### Tertiary (LOW confidence)
- WebSearch results on pitch detection accuracy - general guidance only
- Forum discussions on velocity curves - community knowledge, not authoritative
- smplr demo page - limited documentation on Versilian quality differences

## Metadata

**Confidence breakdown:**
- Pitch detection tuning: LOW - needs empirical testing
- Velocity curves: MEDIUM - research-backed but implementation-specific
- PDF font fixes: HIGH - well-documented jsPDF pattern
- Backend reverb: MEDIUM - approach clear, implementation details vary
- QA process: HIGH - standard software engineering practice

**Research date:** 2026-02-05
**Valid until:** 2026-03-05 (30 days for stable domain)
