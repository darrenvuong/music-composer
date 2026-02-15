/**
 * InstrumentLoader - Lazy soundfont loading with caching.
 *
 * Loads instruments on-demand and caches them for reuse.
 * Uses SplendidGrandPiano for piano (high quality).
 * Uses Versilian for VCSL instruments (high quality, CC0 licensed).
 * Uses Soundfont for GM instruments (smaller files).
 * No silent fallbacks - failures are thrown as errors.
 *
 * Uses smplr's CacheStorage to persist samples across sessions,
 * reducing load times and improving reliability.
 */

import { Soundfont, SplendidGrandPiano, CacheStorage, Versilian, DrumMachine } from 'smplr';

/** Soundfont library type */
export type SoundfontLibrary = 'vcsl' | 'gm';

/** Cache name for storing soundfont samples */
const SAMPLE_CACHE_NAME = 'smplr-samples-v1';

/** Singleton cache storage instance */
let sampleStorage: CacheStorage | null = null;

/**
 * Get the sample cache storage.
 * Creates on first call, reuses thereafter.
 */
function getSampleStorage(): CacheStorage {
  if (!sampleStorage) {
    sampleStorage = new CacheStorage(SAMPLE_CACHE_NAME);
    console.log('[instrumentLoader] Sample cache storage initialized');
  }
  return sampleStorage;
}

/**
 * VCSL (Versilian) instrument name mappings.
 * Maps our instrument IDs to Versilian sfz_files.json paths.
 * VCSL is high quality, CC0 licensed.
 *
 * NOTE: VCSL only has percussion instruments, not orchestral strings/woodwinds/brass.
 * Use GM (General MIDI) for full orchestral instrument support.
 */
const VCSL_MAP: Record<string, string> = {
  // Pitched Percussion
  timpani: 'Membranophones/Struck Membranophones/Timpani 1 - Hit',
  xylophone: 'Idiophones/Struck Idiophones/Xylophone - Hard Mallets',
  glockenspiel: 'Idiophones/Struck Idiophones/Glockenspiel',
  vibraphone: 'Idiophones/Struck Idiophones/Vibraphone - Hard Mallets',
  marimba: 'Idiophones/Struck Idiophones/Marimba',
  'tubular-bells': 'Idiophones/Struck Idiophones/Tubular Bells 1',

  // Phase 8.1: Expanded instrument library
  harp: 'Chordophones/Composite Chordophones/Concert Harp',
  'tenor-saxophone': 'Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato',
  recorder: 'Aerophones/Edge-blown Aerophones/Baroque Alto Recorder - Sustain',
  harpsichord: 'Chordophones/Zithers/Harpsichord, Italian',
  'pipe-organ': 'Aerophones/Edge-blown Aerophones/Pipe Organ - Loud',
};

/**
 * General MIDI soundfont instrument name mappings.
 * Maps our instrument IDs to General MIDI soundfont names.
 * GM is smaller file size, faster to load.
 */
const SOUNDFONT_MAP: Record<string, string> = {
  // Piano
  piano: 'acoustic_grand_piano',
  // Strings
  violin: 'violin',
  viola: 'viola',
  cello: 'cello',
  contrabass: 'contrabass',
  // Woodwinds
  flute: 'flute',
  piccolo: 'piccolo',
  oboe: 'oboe',
  'english-horn': 'english_horn',
  clarinet: 'clarinet',
  bassoon: 'bassoon',
  'alto-saxophone': 'alto_sax',
  // Brass
  trumpet: 'trumpet',
  'french-horn': 'french_horn',
  trombone: 'trombone',
  tuba: 'tuba',
  // Pitched Percussion
  timpani: 'timpani',
  xylophone: 'xylophone',
  glockenspiel: 'glockenspiel',
  vibraphone: 'vibraphone',
  marimba: 'marimba',
  'tubular-bells': 'tubular_bells',
  celesta: 'celesta',
  // Plucked (GM only)
  'acoustic-guitar-nylon': 'acoustic_guitar_nylon',
  'acoustic-guitar-steel': 'acoustic_guitar_steel',
  'acoustic-bass': 'acoustic_bass',
  'electric-bass': 'electric_bass_finger',
  // Default fallback
  default: 'acoustic_grand_piano',
};

/**
 * GM MIDI drum note → smplr DrumMachine group name mapping.
 * Full General MIDI percussion map (notes 35-81) to TR-808 sample names.
 */
const MIDI_DRUM_MAP: Record<number, string> = {
  // Bass Drums
  35: 'kick',         // Acoustic Bass Drum
  36: 'kick',         // Bass Drum 1
  // Snare & Side Stick
  37: 'rimshot',      // Side Stick
  38: 'snare',        // Acoustic Snare
  39: 'clap',         // Hand Clap
  40: 'snare',        // Electric Snare
  // Toms
  41: 'tom-low',      // Low Floor Tom
  43: 'tom-low',      // High Floor Tom
  45: 'mid-tom',      // Low Tom
  47: 'mid-tom',      // Low-Mid Tom
  48: 'tom-hi',       // Hi-Mid Tom
  50: 'tom-hi',       // High Tom
  // Hi-Hats
  42: 'hihat-close',  // Closed Hi-Hat
  44: 'hihat-close',  // Pedal Hi-Hat
  46: 'hihat-open',   // Open Hi-Hat
  // Cymbals
  49: 'cymbal',       // Crash Cymbal 1
  51: 'cymbal',       // Ride Cymbal 1
  52: 'cymbal',       // Chinese Cymbal
  55: 'cymbal',       // Splash Cymbal
  57: 'cymbal',       // Crash Cymbal 2
  59: 'cymbal',       // Ride Cymbal 2
  53: 'cymbal',       // Ride Bell
  // Cowbell & Misc
  56: 'cowbell',      // Cowbell
  54: 'rimshot',      // Tambourine
  58: 'maraca',       // Vibraslap
  // Latin Percussion
  60: 'conga-hi',     // Hi Bongo
  61: 'conga-mid',    // Low Bongo
  62: 'conga-hi',     // Mute Hi Conga
  63: 'conga-mid',    // Open Hi Conga
  64: 'conga-low',    // Low Conga
  65: 'tom-hi',       // High Timbale
  66: 'mid-tom',      // Low Timbale
  67: 'cowbell',      // High Agogo
  68: 'cowbell',      // Low Agogo
  69: 'maraca',       // Cabasa
  70: 'maraca',       // Maracas
  71: 'rimshot',      // Short Whistle
  72: 'rimshot',      // Long Whistle
  73: 'rimshot',      // Short Guiro
  74: 'rimshot',      // Long Guiro
  75: 'clave',        // Claves
  76: 'clave',        // Hi Wood Block
  77: 'clave',        // Low Wood Block
  78: 'snare',        // Mute Cuica
  79: 'snare',        // Open Cuica
  80: 'rimshot',      // Mute Triangle
  81: 'rimshot',      // Open Triangle
};

/**
 * Common interface for loaded instruments.
 */
export interface LoadedInstrument {
  play: (note: { note: number; velocity?: number; duration?: number; time?: number }) => void;
  stop: () => void;
}

/**
 * Manages lazy loading and caching of instrument soundfonts.
 */
class InstrumentLoader {
  private loaded: Map<string, LoadedInstrument> = new Map();
  private loading: Map<string, Promise<LoadedInstrument>> = new Map();
  private audioContext: AudioContext | null = null;
  private destination: AudioNode | null = null;

  /**
   * Get the AudioContext. Must call setAudioContext first.
   * Throws if no context has been set.
   */
  getAudioContext(): AudioContext {
    if (!this.audioContext) {
      throw new Error('AudioContext not set. Call setAudioContext() before loading instruments.');
    }
    return this.audioContext;
  }

  /**
   * Set the AudioContext for all instruments.
   * MUST be the same context used for scheduling to ensure synchronized timing.
   */
  setAudioContext(context: AudioContext): void {
    this.audioContext = context;
  }

  /**
   * Set the destination node for all instruments.
   * Must be called before loading instruments.
   */
  setDestination(destination: AudioNode): void {
    this.destination = destination;
  }

  /**
   * Load an instrument by ID.
   * Returns cached instrument if already loaded.
   * Returns in-progress promise if currently loading.
   * Throws error if instrument fails to load (no silent fallbacks).
   *
   * @param instrumentId The instrument ID (e.g., 'violin', 'violin-gm')
   * @param library Optional library override. If not specified:
   *   - IDs ending in '-gm' use 'gm' library
   *   - All other IDs use 'vcsl' library (default)
   */
  async load(instrumentId: string, library?: SoundfontLibrary): Promise<LoadedInstrument> {
    // Extract base instrument ID (remove -gm suffix if present)
    const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;

    // Determine library: explicit > suffix > available in VCSL > default to GM
    let effectiveLibrary: SoundfontLibrary;
    if (library) {
      effectiveLibrary = library;
    } else if (instrumentId.endsWith('-gm')) {
      effectiveLibrary = 'gm';
    } else if (VCSL_MAP[baseId]) {
      // Only use VCSL if the instrument actually exists in VCSL
      effectiveLibrary = 'vcsl';
    } else {
      // Default to GM for instruments not in VCSL
      effectiveLibrary = 'gm';
    }

    // Cache key includes library to allow both VCSL and GM versions to coexist
    const cacheKey = `${baseId}-${effectiveLibrary}`;

    // Return cached instrument if already loaded
    const cached = this.loaded.get(cacheKey);
    if (cached) return cached;

    // Return in-progress load if already loading
    const inProgress = this.loading.get(cacheKey);
    if (inProgress) return inProgress;

    // Start new load
    const loadPromise = this.loadInstrument(baseId, effectiveLibrary);
    this.loading.set(cacheKey, loadPromise);

    try {
      const instrument = await loadPromise;
      this.loaded.set(cacheKey, instrument);
      this.loading.delete(cacheKey);
      return instrument;
    } catch (error) {
      this.loading.delete(cacheKey);
      console.error(`[instrumentLoader] FAILED to load instrument "${instrumentId}" (${effectiveLibrary}):`, error);
      throw new Error(`Failed to load instrument "${instrumentId}": ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Internal method to load a specific instrument.
   * Uses SplendidGrandPiano for piano (high quality, special case).
   * Uses Versilian for VCSL instruments (high quality, CC0 licensed).
   * Uses Soundfont for GM instruments (smaller files).
   * Throws on failure - no silent fallbacks.
   * Uses CacheStorage for persistent sample caching.
   */
  private async loadInstrument(
    instrumentId: string,
    library: SoundfontLibrary
  ): Promise<LoadedInstrument> {
    const context = this.getAudioContext();
    const dest = this.destination ?? context.destination;

    // Get sample storage for persistent caching
    const storage = getSampleStorage();

    console.log(`[instrumentLoader] Loading instrument: ${instrumentId} (${library}) with cache...`);

    // Use high-quality SplendidGrandPiano for piano (special case, ignores library)
    if (instrumentId === 'piano') {
      const piano = new SplendidGrandPiano(context, {
        destination: dest,
        storage,
      });
      await piano.load;
      console.log('[instrumentLoader] SplendidGrandPiano loaded');

      return {
        play: (note) => {
          piano.start({
            note: note.note,
            velocity: note.velocity ?? 80,
            duration: note.duration,
            time: note.time ?? context.currentTime,
          });
        },
        stop: () => piano.stop(),
      };
    }

    // Use DrumMachine for drum kit (special case, ignores library)
    if (instrumentId === 'drum-kit') {
      const dmName = 'TR-808';
      console.log(`[instrumentLoader] Loading DrumMachine: ${dmName}...`);

      // Boost drum output — TR-808 samples are quieter than soundfont instruments
      const drumGain = context.createGain();
      drumGain.gain.value = 2.0;
      drumGain.connect(dest);

      const dm = new DrumMachine(context, {
        instrument: dmName,
        destination: drumGain,
        storage,
      });
      await dm.load;
      console.log(`[instrumentLoader] DrumMachine ${dmName} loaded. Groups: ${dm.getGroupNames().join(', ')}`);

      return {
        play: (note) => {
          // Map MIDI note number to drum sample group name
          const sampleName = MIDI_DRUM_MAP[note.note];
          if (!sampleName) {
            console.warn(`[instrumentLoader] No drum sample for MIDI note ${note.note}`);
            return;
          }
          dm.start({
            note: sampleName,
            velocity: note.velocity ?? 80,
            duration: note.duration,
            time: note.time ?? context.currentTime,
          });
        },
        stop: () => dm.stop({}),
      };
    }

    // Use VCSL (Versilian) for high-quality orchestral instruments
    if (library === 'vcsl') {
      const vcslName = VCSL_MAP[instrumentId];
      if (!vcslName) {
        throw new Error(
          `Unknown VCSL instrument: "${instrumentId}". Available: ${Object.keys(VCSL_MAP).join(', ')}`
        );
      }
      console.log(`[instrumentLoader] Loading Versilian VCSL: ${vcslName}...`);

      const vcsl = new Versilian(context, {
        instrument: vcslName,
        destination: dest,
        storage,
      });
      await vcsl.load;
      console.log(`[instrumentLoader] Versilian ${vcslName} loaded`);

      return {
        play: (note) => {
          vcsl.start({
            note: note.note,
            velocity: note.velocity ?? 80,
            duration: note.duration,
            time: note.time ?? context.currentTime,
          });
        },
        stop: () => vcsl.stop(),
      };
    }

    // Use Soundfont (General MIDI) for smaller file sizes
    const soundfontName = SOUNDFONT_MAP[instrumentId];
    if (!soundfontName) {
      throw new Error(
        `Unknown GM instrument: "${instrumentId}". Available: ${Object.keys(SOUNDFONT_MAP).join(', ')}`
      );
    }
    console.log(`[instrumentLoader] Loading Soundfont GM: ${soundfontName}...`);

    const sf = new Soundfont(context, {
      instrument: soundfontName,
      destination: dest,
      storage,
    });
    await sf.load;
    console.log(`[instrumentLoader] Soundfont ${soundfontName} loaded`);

    return {
      play: (note) => {
        sf.start({
          note: note.note,
          velocity: note.velocity ?? 80,
          duration: note.duration,
          time: note.time ?? context.currentTime,
        });
      },
      stop: () => sf.stop(),
    };
  }

  /**
   * Compute the cache key for an instrument.
   * Uses VCSL if available, otherwise GM.
   */
  private getCacheKey(instrumentId: string): string {
    const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
    let effectiveLibrary: SoundfontLibrary;
    if (instrumentId.endsWith('-gm')) {
      effectiveLibrary = 'gm';
    } else if (VCSL_MAP[baseId]) {
      effectiveLibrary = 'vcsl';
    } else {
      effectiveLibrary = 'gm';
    }
    return `${baseId}-${effectiveLibrary}`;
  }

  /**
   * Check if an instrument is fully loaded.
   */
  isLoaded(instrumentId: string): boolean {
    return this.loaded.has(this.getCacheKey(instrumentId));
  }

  /**
   * Check if an instrument is currently loading.
   */
  isLoading(instrumentId: string): boolean {
    return this.loading.has(this.getCacheKey(instrumentId));
  }

  /**
   * Preload instruments for a composition.
   * Loads all instruments in parallel.
   */
  async preloadForComposition(instrumentIds: string[]): Promise<void> {
    const uniqueIds = [...new Set(instrumentIds)];
    console.log(`[instrumentLoader] Preloading instruments: ${uniqueIds.join(', ')}`);
    console.log(`[instrumentLoader] Already loaded: ${[...this.loaded.keys()].join(', ') || 'none'}`);
    await Promise.all(uniqueIds.map(id => this.load(id)));
    console.log(`[instrumentLoader] All instruments preloaded. Total loaded: ${this.loaded.size}`);
    console.log(`[instrumentLoader] Loaded instrument IDs: ${[...this.loaded.keys()].join(', ')}`);
  }

  /**
   * Get a loaded instrument (returns undefined if not loaded).
   */
  getLoaded(instrumentId: string): LoadedInstrument | undefined {
    return this.loaded.get(this.getCacheKey(instrumentId));
  }

  /**
   * Clear all loaded instruments (for testing/cleanup).
   */
  clearAll(): void {
    this.loaded.forEach(instrument => {
      try {
        instrument.stop();
      } catch {
        // Ignore errors during cleanup
      }
    });
    this.loaded.clear();
    this.loading.clear();
  }
}

// Singleton instance
export const instrumentLoader = new InstrumentLoader();

/**
 * Convenience function to load an instrument.
 * @param instrumentId The instrument ID (e.g., 'violin', 'violin-gm')
 * @param library Optional library override ('vcsl' or 'gm')
 */
export async function loadInstrument(
  instrumentId: string,
  library?: SoundfontLibrary
): Promise<LoadedInstrument> {
  return instrumentLoader.load(instrumentId, library);
}

/**
 * Convenience function to get a loaded instrument.
 */
export function getLoadedInstrument(instrumentId: string): LoadedInstrument | undefined {
  return instrumentLoader.getLoaded(instrumentId);
}

/**
 * Check if an instrument is ready for playback.
 */
export function isInstrumentReady(instrumentId: string): boolean {
  return instrumentLoader.isLoaded(instrumentId);
}

/**
 * Check if an instrument is currently loading.
 */
export function isInstrumentLoading(instrumentId: string): boolean {
  return instrumentLoader.isLoading(instrumentId);
}

export { InstrumentLoader };
