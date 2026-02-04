# Phase 8: Instruments & Sound Library - Research

**Researched:** 2026-02-03
**Domain:** Web Audio, Soundfonts, Sound Effects, UI Components
**Confidence:** HIGH

## Summary

This phase expands the instrument library and adds a sound effects system for the web frontend. The existing codebase already has a solid foundation: `smplr` library with `CacheStorage` for persistent caching, a singleton `InstrumentLoader` pattern, and an `InstrumentPicker` component with family filtering.

The key work involves: (1) expanding the instrument registry with additional orchestral instruments, (2) creating a sound effects loading/playback system using Howler.js, (3) building a unified browser UI with tabs for instruments vs sound effects, and (4) adding loading state indicators and preview functionality.

**Primary recommendation:** Extend existing patterns rather than introducing new libraries for instruments. Use Howler.js for sound effects (simpler than smplr for one-shot/looping audio files). Build on the existing InstrumentPicker component to create the unified browser.

## Standard Stack

The established libraries/tools for this domain:

### Core (Already in Codebase)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| smplr | ^0.16.4 | Soundfont loading/playback | Already used, supports Soundfont (General MIDI), SplendidGrandPiano, **Versilian (VCSL)**, CacheStorage |
| audio-bridge | workspace | Instrument loading abstraction | Existing singleton InstrumentLoader with lazy loading |

### Dual Library Support (VCSL vs GM)

**Decision:** Support both VCSL (high quality) and General MIDI (smaller) for A/B quality comparison.

| Library | Class | Quality | Size | Use Case |
|---------|-------|---------|------|----------|
| VCSL | `Versilian` | High | ~20-50MB/instrument | Default for all orchestral instruments |
| GM | `Soundfont` | Good | ~2-5MB/instrument | Testing/comparison, fallback |

**Why both:**
- VCSL is CC0 licensed (public domain), high quality, but larger files
- GM is smaller and faster to load, useful for quick testing
- User can A/B compare to decide which quality level works for their needs
- Eventually may want to let users choose (fast load vs best quality)

### New Additions
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| howler.js | ^2.2.4 | Sound effects playback | One-shot and looping audio files (helicopters, rain, etc.) |

### Why Howler.js for Sound Effects

Sound effects require different capabilities than instrument samples:
- **One-shot playback** at specific beat/measure
- **Looping ambient layers** that play continuously
- **Preload/cache** with simple API
- **Volume control and fade** for smooth transitions

Howler.js is lightweight (7KB gzipped), has automatic caching, supports sprites, and is widely used for game audio. It's simpler than extending smplr for non-musical audio.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Howler.js | Web Audio API directly | More control but significantly more code for basic playback |
| Howler.js | Tone.js | Overkill for sound effects; better suited for synthesis |
| Soundfont (General MIDI) | Versilian VCSL | Higher quality but larger files, smplr supports both |

**Installation:**
```bash
npm install howler --save -w packages/audio-bridge
npm install @types/howler --save-dev -w packages/audio-bridge
```

## Architecture Patterns

### Recommended Project Structure
```
packages/audio-bridge/src/
├── instrumentLoader.ts          # Existing - extend SOUNDFONT_MAP
├── soundEffectLoader.ts         # NEW - Howler-based sound effect loader
├── types.ts                     # Shared audio types
└── index.ts                     # Exports

packages/music-engine/src/instruments/
├── registry.ts                  # Existing - add new instruments
└── soundEffects.ts              # NEW - sound effect metadata registry

apps/web/src/components/
├── InstrumentPicker.tsx         # Refactor to unified browser
├── InstrumentBrowser.tsx        # NEW - tabbed UI container
├── SoundEffectPicker.tsx        # NEW - sound effects tab content
└── InstrumentPreview.tsx        # NEW - preview button component
```

### Pattern 1: Extend Existing InstrumentLoader

**What:** Add new instruments to SOUNDFONT_MAP, which maps to General MIDI names
**When to use:** All new orchestral instruments (oboe, bassoon, french horn, tuba, etc.)
**Example:**
```typescript
// packages/audio-bridge/src/instrumentLoader.ts
// Extend existing SOUNDFONT_MAP

const SOUNDFONT_MAP: Record<string, string> = {
  // Existing
  piano: 'acoustic_grand_piano',
  violin: 'violin',
  viola: 'viola',
  cello: 'cello',
  flute: 'flute',
  clarinet: 'clarinet',
  trumpet: 'trumpet',
  trombone: 'trombone',

  // NEW: Additional Strings
  contrabass: 'contrabass',

  // NEW: Woodwinds
  oboe: 'oboe',
  bassoon: 'bassoon',
  piccolo: 'piccolo',
  'english-horn': 'english_horn',

  // NEW: Brass
  'french-horn': 'french_horn',
  tuba: 'tuba',

  // NEW: Percussion (pitched)
  timpani: 'timpani',
  xylophone: 'xylophone',
  glockenspiel: 'glockenspiel',
  vibraphone: 'vibraphone',
  marimba: 'marimba',
  'tubular-bells': 'tubular_bells',

  // Fallback
  default: 'acoustic_grand_piano',
};
```

### Pattern 2: Sound Effect Loader with Howler.js

**What:** Separate loader for non-musical audio (sound effects)
**When to use:** Cinematic sounds, ambient loops, one-shot effects
**Example:**
```typescript
// packages/audio-bridge/src/soundEffectLoader.ts
import { Howl, Howler } from 'howler';

interface SoundEffect {
  howl: Howl;
  isLoaded: boolean;
}

class SoundEffectLoader {
  private effects: Map<string, SoundEffect> = new Map();
  private loading: Map<string, Promise<SoundEffect>> = new Map();

  async load(effectId: string, url: string, loop: boolean = false): Promise<SoundEffect> {
    const cached = this.effects.get(effectId);
    if (cached?.isLoaded) return cached;

    const inProgress = this.loading.get(effectId);
    if (inProgress) return inProgress;

    const promise = new Promise<SoundEffect>((resolve, reject) => {
      const howl = new Howl({
        src: [url],
        preload: true,
        loop,
        onload: () => {
          const effect = { howl, isLoaded: true };
          this.effects.set(effectId, effect);
          this.loading.delete(effectId);
          resolve(effect);
        },
        onloaderror: (id, error) => {
          this.loading.delete(effectId);
          reject(new Error(`Failed to load sound effect: ${effectId}`));
        },
      });
    });

    this.loading.set(effectId, promise);
    return promise;
  }

  play(effectId: string, options?: { volume?: number; time?: number }): number | undefined {
    const effect = this.effects.get(effectId);
    if (!effect?.isLoaded) return undefined;

    effect.howl.volume(options?.volume ?? 1);
    return effect.howl.play();
  }

  stop(effectId: string): void {
    const effect = this.effects.get(effectId);
    effect?.howl.stop();
  }

  setVolume(effectId: string, volume: number): void {
    const effect = this.effects.get(effectId);
    effect?.howl.volume(volume);
  }
}

export const soundEffectLoader = new SoundEffectLoader();
```

### Pattern 3: Loading State Management

**What:** Track instrument/effect loading state for UI indicators
**When to use:** Show loading progress, disable playback until ready
**Example:**
```typescript
// apps/web/src/hooks/useInstrumentLoading.ts
import { useState, useEffect, useCallback } from 'react';
import { instrumentLoader } from 'audio-bridge';

interface LoadingState {
  isLoading: boolean;
  loadedInstruments: Set<string>;
  loadingInstruments: Set<string>;
  progress: number; // 0-100
}

export function useInstrumentLoading(instrumentIds: string[]) {
  const [state, setState] = useState<LoadingState>({
    isLoading: false,
    loadedInstruments: new Set(),
    loadingInstruments: new Set(),
    progress: 0,
  });

  const preload = useCallback(async () => {
    if (instrumentIds.length === 0) return;

    setState(prev => ({
      ...prev,
      isLoading: true,
      loadingInstruments: new Set(instrumentIds),
    }));

    let loaded = 0;
    for (const id of instrumentIds) {
      try {
        await instrumentLoader.load(id);
        loaded++;
        setState(prev => ({
          ...prev,
          loadedInstruments: new Set(prev.loadedInstruments).add(id),
          loadingInstruments: new Set([...prev.loadingInstruments].filter(i => i !== id)),
          progress: Math.round((loaded / instrumentIds.length) * 100),
        }));
      } catch (error) {
        console.warn(`Failed to load instrument ${id}:`, error);
      }
    }

    setState(prev => ({ ...prev, isLoading: false }));
  }, [instrumentIds]);

  return { ...state, preload };
}
```

### Pattern 4: Unified Browser with Tabs

**What:** Single component with Instruments | Sound Effects tabs
**When to use:** Main instrument/sound selection UI
**Example:**
```typescript
// apps/web/src/components/InstrumentBrowser.tsx
import { useState } from 'react';
import { InstrumentPicker } from './InstrumentPicker';
import { SoundEffectPicker } from './SoundEffectPicker';

type BrowserTab = 'instruments' | 'effects';

interface InstrumentBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectInstrument: (instrumentId: string) => void;
  onSelectSoundEffect: (effectId: string) => void;
}

export function InstrumentBrowser({
  isOpen,
  onClose,
  onSelectInstrument,
  onSelectSoundEffect,
}: InstrumentBrowserProps) {
  const [activeTab, setActiveTab] = useState<BrowserTab>('instruments');

  if (!isOpen) return null;

  return (
    <div className="instrument-browser-overlay" onClick={onClose}>
      <div className="instrument-browser" onClick={e => e.stopPropagation()}>
        <div className="browser-tabs">
          <button
            className={activeTab === 'instruments' ? 'active' : ''}
            onClick={() => setActiveTab('instruments')}
          >
            Instruments
          </button>
          <button
            className={activeTab === 'effects' ? 'active' : ''}
            onClick={() => setActiveTab('effects')}
          >
            Sound Effects
          </button>
        </div>

        {activeTab === 'instruments' ? (
          <InstrumentPicker onSelect={onSelectInstrument} />
        ) : (
          <SoundEffectPicker onSelect={onSelectSoundEffect} />
        )}
      </div>
    </div>
  );
}
```

### Anti-Patterns to Avoid
- **Loading instruments on play button click:** Causes noticeable delay. Load when composition loads or track is added.
- **Blocking UI during load:** Use non-blocking indicators. Let users continue editing while instruments load in background.
- **Large monolithic sound effect files:** Split into sprites or individual files for targeted loading.
- **Mixing instrument and sound effect APIs:** Keep them separate - instruments use smplr/Soundfont, effects use Howler.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Audio caching | Custom IndexedDB storage | smplr's CacheStorage | Already integrated, handles sample caching automatically |
| Sound sprites | Manual audio slicing | Howler.js sprites | Define offset/duration in config, Howler handles playback |
| General MIDI instruments | Custom sample loading | smplr Soundfont class | 128+ instruments available via MusyngKite/FluidR3_GM |
| Volume normalization | Manual gain calculations | Library volume controls | Both smplr and Howler normalize 0-1 range |
| Cross-browser audio | Manual fallbacks | Howler.js | Handles Web Audio API with HTML5 Audio fallback |

**Key insight:** The existing audio infrastructure (smplr + CacheStorage) handles the hard parts. Extending it is much simpler than building custom solutions.

## Common Pitfalls

### Pitfall 1: Loading All Instruments at Startup
**What goes wrong:** App becomes slow to start, wastes bandwidth for unused instruments
**Why it happens:** Eager loading seems simpler than lazy loading
**How to avoid:** Piano loads at startup. All other instruments lazy-load when:
  - A composition is loaded that uses them
  - User adds a track with that instrument
**Warning signs:** Slow initial page load, high network waterfall on startup

### Pitfall 2: Blocking Playback During Load
**What goes wrong:** User clicks play, nothing happens for seconds while instruments load
**Why it happens:** Loading happens in play handler instead of preemptively
**How to avoid:**
  - Trigger preload when composition/MIDI loads (not on play)
  - Show "Loading instruments..." indicator
  - Disable play button until ready
**Warning signs:** User confusion when play doesn't work immediately

### Pitfall 3: Sound Effect Files Too Large
**What goes wrong:** 50MB helicopter sound causes long load times
**Why it happens:** Using uncompressed or full-length recordings
**How to avoid:**
  - Use MP3/OGG format (not WAV)
  - Trim to essential duration (1-5 seconds for most effects)
  - Looping effects can be short clips that loop seamlessly
**Warning signs:** Individual sound files > 1MB

### Pitfall 4: Cache Storage Quota Exceeded
**What goes wrong:** Browser throws quota exceeded error, samples won't cache
**Why it happens:** Too many large samples cached without cleanup
**How to avoid:**
  - Request persistent storage for important data
  - Implement LRU eviction for least-used instruments
  - Monitor storage usage in dev tools
**Warning signs:** Console errors about quota, samples re-downloading

### Pitfall 5: Preview Audio Overlap
**What goes wrong:** User clicks multiple instrument previews, sounds overlap chaotically
**Why it happens:** Not stopping previous preview before starting new one
**How to avoid:**
  - Stop any playing preview before starting new one
  - Use singleton preview player
  - Short preview duration (1-2 seconds)
**Warning signs:** Overlapping sounds when clicking through instruments quickly

## Code Examples

Verified patterns from official sources:

### Howler.js Basic Usage
```typescript
// Source: https://github.com/goldfire/howler.js
import { Howl } from 'howler';

// One-shot sound effect
const explosion = new Howl({
  src: ['/sounds/explosion.mp3'],
  preload: true,
  volume: 0.8,
});
explosion.play();

// Looping ambient sound
const rain = new Howl({
  src: ['/sounds/rain.mp3'],
  preload: true,
  loop: true,
  volume: 0.3,
});
const rainId = rain.play();
rain.fade(0, 0.3, 2000, rainId); // Fade in over 2 seconds
```

### smplr CacheStorage Pattern
```typescript
// Source: https://github.com/danigb/smplr (already used in codebase)
import { Soundfont, Versilian, CacheStorage } from 'smplr';

const storage = new CacheStorage('smplr-samples-v1');

// General MIDI (smaller, faster)
const oboeGM = new Soundfont(context, {
  instrument: 'oboe',
  destination: context.destination,
  storage,
});
await oboeGM.load;

// Versilian VCSL (higher quality, CC0 licensed)
const oboeVCSL = new Versilian(context, {
  instrument: 'oboe',
  destination: context.destination,
  storage,
});
await oboeVCSL.load;
```

### Instrument Preview Component
```typescript
// Preview button that plays sample note
function InstrumentPreview({ instrumentId }: { instrumentId: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const previewRef = useRef<LoadedInstrument | null>(null);

  const handlePreview = async () => {
    // Stop any existing preview
    previewRef.current?.stop();
    setIsPlaying(true);

    try {
      const instrument = await instrumentLoader.load(instrumentId);
      previewRef.current = instrument;
      // Play middle C for 1 second
      instrument.play({ note: 60, velocity: 80, duration: 1 });

      setTimeout(() => setIsPlaying(false), 1000);
    } catch (error) {
      setIsPlaying(false);
    }
  };

  return (
    <button onClick={handlePreview} disabled={isPlaying}>
      {isPlaying ? 'Playing...' : 'Preview'}
    </button>
  );
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| soundfont-player | smplr | 2023+ | Modern API, better caching, multiple instrument types |
| Manual caching | CacheStorage API | 2022+ | Persistent sample storage across sessions |
| HTML5 Audio | Web Audio API + Howler | 2020+ | Lower latency, better control, sprites support |

**Deprecated/outdated:**
- `soundfont-player`: Archived, replaced by smplr
- Manual AudioBuffer caching: Use CacheStorage instead

## Additional Instruments to Add

Based on VCSL availability and context decisions, add these to the registry:

### Strings (Complete Orchestra)
- contrabass (double bass)

### Woodwinds (Expand)
- oboe
- bassoon
- piccolo
- english-horn

### Brass (Expand)
- french-horn
- tuba

### Pitched Percussion
- timpani
- xylophone
- glockenspiel
- vibraphone
- marimba
- tubular-bells

### VCSL (Versilian) Instrument Names
The smplr Versilian class uses these instrument names:
- Strings: `violin`, `viola`, `cello`, `contrabass`
- Woodwinds: `flute`, `clarinet`, `oboe`, `bassoon`, `piccolo`, `english_horn`
- Brass: `trumpet`, `trombone`, `french_horn`, `tuba`
- Percussion: `timpani`, `xylophone`, `glockenspiel`, `vibraphone`, `marimba`, `tubular_bells`

Note: VCSL is CC0 licensed (public domain) - free to use without attribution.

### General MIDI Names Reference (for GM variants)
The smplr Soundfont class uses these General MIDI instrument names:
- `oboe`, `bassoon`, `piccolo`, `english_horn`
- `french_horn`, `tuba`
- `timpani`, `xylophone`, `glockenspiel`, `vibraphone`, `marimba`, `tubular_bells`
- `contrabass`

Full list: https://soundprogramming.net/file-formats/general-midi-instrument-list/

## Sound Effects Categories

Based on context decisions, organize sound effects into these categories:

### Cinematic/Film
- helicopter
- explosion
- vehicle-engine
- car-pass
- airplane

### Nature/Ambient
- rain
- thunder
- wind
- birds
- ocean-waves
- forest

### Urban/Modern
- traffic
- crowd-noise
- city-ambience
- sirens

### Implementation Notes
- Store metadata in `packages/music-engine/src/soundEffects.ts`
- Host files on dev server initially, migrate to CDN before launch
- Use MP3 format for broad compatibility, OGG as fallback
- Target file sizes: one-shots < 500KB, ambient loops < 1MB

## Open Questions

Things that couldn't be fully resolved:

1. ~~**Versilian vs General MIDI Quality**~~ **RESOLVED**
   - **Decision:** Support both with VCSL as default
   - VCSL is CC0 licensed, higher quality (~20-50MB per instrument)
   - GM available via "GM (Test)" toggle for comparison
   - User can A/B compare and decide which quality level works for their needs

2. **Sound Effect Placement in Composition**
   - What we know: Two modes needed - one-shot at beat/measure, looping ambient
   - What's unclear: Exact data model for storing sound effect placements in composition
   - Recommendation: Design simple schema during planning (effectId, startBeat, duration, loop, volume)

3. **Favorites Persistence**
   - What we know: Favorites/recent section requested at top of browser
   - What's unclear: Where to persist (localStorage vs user account)
   - Recommendation: Start with localStorage, migrate to account when user system is built

## Sources

### Primary (HIGH confidence)
- smplr GitHub README - CacheStorage usage, Soundfont API
- Howler.js GitHub README - One-shot and looping audio patterns
- Existing codebase: instrumentLoader.ts, InstrumentPicker.tsx, registry.ts

### Secondary (MEDIUM confidence)
- General MIDI instrument list - https://soundprogramming.net/file-formats/general-midi-instrument-list/
- Versilian VCSL documentation - CC0 license, instrument list
- Web.dev offline data guide - CacheStorage best practices

### Tertiary (LOW confidence)
- smplr Versilian integration - Limited documentation, may need runtime testing

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Using existing libraries (smplr) + well-documented Howler.js
- Architecture: HIGH - Extending proven patterns already in codebase
- Pitfalls: HIGH - Based on common Web Audio patterns and existing codebase issues
- Sound effects: MEDIUM - Howler.js integration is new, patterns are standard

**Research date:** 2026-02-03
**Valid until:** 2026-03-03 (stable domain, 30 days)
