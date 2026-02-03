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

import { Soundfont, SplendidGrandPiano, CacheStorage, Versilian } from 'smplr';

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
 * Maps our instrument IDs to Versilian instrument names.
 * VCSL is high quality, CC0 licensed.
 */
const VCSL_MAP: Record<string, string> = {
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
  // Default fallback
  default: 'acoustic_grand_piano',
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
    // Determine library from ID suffix if not explicitly specified
    const effectiveLibrary = library ?? (instrumentId.endsWith('-gm') ? 'gm' : 'vcsl');

    // Extract base instrument ID (remove -gm suffix if present)
    const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;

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
   * Check if an instrument is fully loaded.
   * Computes the cache key to match how instruments are stored.
   */
  isLoaded(instrumentId: string): boolean {
    const effectiveLibrary = instrumentId.endsWith('-gm') ? 'gm' : 'vcsl';
    const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
    const cacheKey = `${baseId}-${effectiveLibrary}`;
    return this.loaded.has(cacheKey);
  }

  /**
   * Check if an instrument is currently loading.
   * Computes the cache key to match how instruments are stored.
   */
  isLoading(instrumentId: string): boolean {
    const effectiveLibrary = instrumentId.endsWith('-gm') ? 'gm' : 'vcsl';
    const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
    const cacheKey = `${baseId}-${effectiveLibrary}`;
    return this.loading.has(cacheKey);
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
   * Computes the cache key to match how instruments are stored.
   */
  getLoaded(instrumentId: string): LoadedInstrument | undefined {
    const effectiveLibrary = instrumentId.endsWith('-gm') ? 'gm' : 'vcsl';
    const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
    const cacheKey = `${baseId}-${effectiveLibrary}`;
    return this.loaded.get(cacheKey);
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
