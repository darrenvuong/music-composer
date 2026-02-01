/**
 * InstrumentLoader - Lazy soundfont loading with caching.
 *
 * Loads instruments on-demand and caches them for reuse.
 * Uses SplendidGrandPiano for piano (high quality).
 * Uses Soundfont for other instruments.
 * No silent fallbacks - failures are thrown as errors.
 *
 * Uses smplr's CacheStorage to persist samples across sessions,
 * reducing load times and improving reliability.
 */

import { Soundfont, SplendidGrandPiano, CacheStorage } from 'smplr';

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
 * Soundfont instrument name mappings.
 * Maps our instrument IDs to General MIDI soundfont names.
 */
const SOUNDFONT_MAP: Record<string, string> = {
  piano: 'acoustic_grand_piano',
  violin: 'violin',
  viola: 'viola',
  cello: 'cello',
  flute: 'flute',
  clarinet: 'clarinet',
  trumpet: 'trumpet',
  trombone: 'trombone',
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
   */
  async load(instrumentId: string): Promise<LoadedInstrument> {
    // Return cached instrument if already loaded
    const cached = this.loaded.get(instrumentId);
    if (cached) return cached;

    // Return in-progress load if already loading
    const inProgress = this.loading.get(instrumentId);
    if (inProgress) return inProgress;

    // Start new load
    const loadPromise = this.loadInstrument(instrumentId);
    this.loading.set(instrumentId, loadPromise);

    try {
      const instrument = await loadPromise;
      this.loaded.set(instrumentId, instrument);
      this.loading.delete(instrumentId);
      return instrument;
    } catch (error) {
      this.loading.delete(instrumentId);
      console.error(`[instrumentLoader] FAILED to load instrument "${instrumentId}":`, error);
      throw new Error(`Failed to load instrument "${instrumentId}": ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Internal method to load a specific instrument.
   * Uses SplendidGrandPiano for piano (high quality).
   * Uses Soundfont for other instruments.
   * Throws on failure - no silent fallbacks.
   * Uses CacheStorage for persistent sample caching.
   */
  private async loadInstrument(instrumentId: string): Promise<LoadedInstrument> {
    const context = this.getAudioContext();
    const dest = this.destination ?? context.destination;

    // Get sample storage for persistent caching
    const storage = getSampleStorage();

    console.log(`[instrumentLoader] Loading instrument: ${instrumentId} (with cache)...`);

    // Use high-quality SplendidGrandPiano for piano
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

    // Use Soundfont for other instruments
    const soundfontName = SOUNDFONT_MAP[instrumentId];
    if (!soundfontName) {
      throw new Error(`Unknown instrument: "${instrumentId}". Available: piano, ${Object.keys(SOUNDFONT_MAP).join(', ')}`);
    }
    console.log(`[instrumentLoader] Loading Soundfont: ${soundfontName}...`);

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
   */
  isLoaded(instrumentId: string): boolean {
    return this.loaded.has(instrumentId);
  }

  /**
   * Check if an instrument is currently loading.
   */
  isLoading(instrumentId: string): boolean {
    return this.loading.has(instrumentId);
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
    return this.loaded.get(instrumentId);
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
 */
export async function loadInstrument(instrumentId: string): Promise<LoadedInstrument> {
  return instrumentLoader.load(instrumentId);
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
