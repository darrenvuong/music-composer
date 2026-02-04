/**
 * SoundEffectLoader - Loads sound effects using GM Soundfont instruments.
 *
 * Each sound effect maps to a GM instrument name. Playing an effect
 * triggers a MIDI note on that instrument. Uses the same smplr Soundfont
 * class as the instrument loader for consistent loading and caching.
 */

import { Soundfont, CacheStorage } from 'smplr';

/** Cache name - shared with instrument loader for sample dedup */
const SAMPLE_CACHE_NAME = 'smplr-samples-v1';

let sampleStorage: CacheStorage | null = null;
function getSampleStorage(): CacheStorage {
  if (!sampleStorage) {
    sampleStorage = new CacheStorage(SAMPLE_CACHE_NAME);
  }
  return sampleStorage;
}

interface LoadedEffect {
  sf: Soundfont;
  triggerNote: number;
  isLoaded: boolean;
}

class SoundEffectLoader {
  private effects: Map<string, LoadedEffect> = new Map();
  private loading: Map<string, Promise<LoadedEffect>> = new Map();
  private audioContext: AudioContext | null = null;
  private currentPreviewId: string | null = null;

  /**
   * Set the AudioContext. Must be called before loading effects.
   */
  setAudioContext(context: AudioContext): void {
    this.audioContext = context;
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      throw new Error('AudioContext not set. Call setAudioContext() before loading effects.');
    }
    return this.audioContext;
  }

  /**
   * Load a sound effect by its GM soundfont instrument name.
   */
  async load(effectId: string, soundfontId: string, triggerNote: number = 60): Promise<LoadedEffect> {
    const cached = this.effects.get(effectId);
    if (cached?.isLoaded) return cached;

    const inProgress = this.loading.get(effectId);
    if (inProgress) return inProgress;

    const promise = this.loadEffect(effectId, soundfontId, triggerNote);
    this.loading.set(effectId, promise);

    try {
      const effect = await promise;
      this.effects.set(effectId, effect);
      this.loading.delete(effectId);
      return effect;
    } catch (error) {
      this.loading.delete(effectId);
      console.error(`[soundEffectLoader] FAILED to load effect "${effectId}":`, error);
      throw new Error(`Failed to load sound effect "${effectId}": ${error instanceof Error ? error.message : error}`);
    }
  }

  private async loadEffect(effectId: string, soundfontId: string, triggerNote: number): Promise<LoadedEffect> {
    const context = this.getAudioContext();
    const storage = getSampleStorage();

    console.log(`[soundEffectLoader] Loading effect: ${effectId} (GM: ${soundfontId})`);

    const sf = new Soundfont(context, {
      instrument: soundfontId,
      destination: context.destination,
      storage,
    });
    await sf.load;

    console.log(`[soundEffectLoader] Effect loaded: ${effectId}`);
    return { sf, triggerNote, isLoaded: true };
  }

  /**
   * Play a loaded sound effect by triggering its MIDI note.
   */
  play(effectId: string, options?: { volume?: number; duration?: number }): void {
    const effect = this.effects.get(effectId);
    if (!effect?.isLoaded) {
      console.warn(`[soundEffectLoader] Cannot play "${effectId}" - not loaded`);
      return;
    }

    effect.sf.start({
      note: effect.triggerNote,
      velocity: (options?.volume ?? 0.8) * 127,
      duration: options?.duration ?? 3,
    });
  }

  /**
   * Stop a sound effect.
   */
  stop(effectId: string): void {
    const effect = this.effects.get(effectId);
    if (effect?.isLoaded) {
      effect.sf.stop();
    }
  }

  /**
   * Play a preview, stopping any previous preview.
   */
  playPreview(effectId: string, options?: { volume?: number }): void {
    if (this.currentPreviewId) {
      this.stopPreview();
    }

    this.currentPreviewId = effectId;
    this.play(effectId, { volume: options?.volume ?? 0.7, duration: 3 });
  }

  /**
   * Stop the current preview.
   */
  stopPreview(): void {
    if (this.currentPreviewId) {
      this.stop(this.currentPreviewId);
      this.currentPreviewId = null;
    }
  }

  /**
   * Check if an effect is loaded.
   */
  isLoaded(effectId: string): boolean {
    return this.effects.get(effectId)?.isLoaded ?? false;
  }

  /**
   * Check if an effect is currently loading.
   */
  isLoading(effectId: string): boolean {
    return this.loading.has(effectId);
  }

  /**
   * Clear all loaded effects.
   */
  clearAll(): void {
    this.effects.forEach(effect => {
      try {
        effect.sf.stop();
      } catch {
        // Ignore cleanup errors
      }
    });
    this.effects.clear();
    this.loading.clear();
    this.currentPreviewId = null;
  }
}

// Singleton instance
export const soundEffectLoader = new SoundEffectLoader();
export { SoundEffectLoader };
