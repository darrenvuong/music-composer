/**
 * SoundEffectLoader - Lazy loading and playback of sound effects.
 *
 * Uses Howler.js for audio playback. Supports one-shot and looping sounds.
 * Follows the same singleton pattern as InstrumentLoader.
 */

import { Howl } from 'howler';
import type { SoundEffect, SoundEffectLoadOptions, SoundEffectPlayOptions } from './types';

class SoundEffectLoader {
  private effects: Map<string, SoundEffect> = new Map();
  private loading: Map<string, Promise<SoundEffect>> = new Map();
  private currentPreview: { effectId: string; soundId: number } | null = null;

  /**
   * Load a sound effect from a URL.
   * Returns cached effect if already loaded.
   * Returns in-progress promise if currently loading.
   */
  async load(effectId: string, url: string, options?: SoundEffectLoadOptions): Promise<SoundEffect> {
    // Return cached effect if loaded
    const cached = this.effects.get(effectId);
    if (cached?.isLoaded) return cached;

    // Return in-progress load
    const inProgress = this.loading.get(effectId);
    if (inProgress) return inProgress;

    // Start new load
    const promise = this.loadEffect(effectId, url, options);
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

  private loadEffect(effectId: string, url: string, options?: SoundEffectLoadOptions): Promise<SoundEffect> {
    console.log(`[soundEffectLoader] Loading effect: ${effectId} from ${url}`);

    return new Promise((resolve, reject) => {
      const howl = new Howl({
        src: [url],
        preload: true,
        loop: options?.loop ?? false,
        volume: options?.volume ?? 1,
        onload: () => {
          console.log(`[soundEffectLoader] Effect loaded: ${effectId}`);
          resolve({
            howl,
            isLoaded: true,
            loop: options?.loop ?? false,
          });
        },
        onloaderror: (_id, error) => {
          reject(new Error(`Load error: ${error}`));
        },
      });
    });
  }

  /**
   * Play a loaded sound effect.
   * Returns the Howler sound ID for tracking.
   */
  play(effectId: string, options?: SoundEffectPlayOptions): number | undefined {
    const effect = this.effects.get(effectId);
    if (!effect?.isLoaded) {
      console.warn(`[soundEffectLoader] Cannot play "${effectId}" - not loaded`);
      return undefined;
    }

    if (options?.volume !== undefined) {
      effect.howl.volume(options.volume);
    }

    const soundId = effect.howl.play();

    if (options?.fadeIn && options.fadeIn > 0) {
      effect.howl.fade(0, options.volume ?? effect.howl.volume(), options.fadeIn, soundId);
    }

    return soundId;
  }

  /**
   * Stop a sound effect.
   */
  stop(effectId: string): void {
    const effect = this.effects.get(effectId);
    effect?.howl.stop();
  }

  /**
   * Set volume for a sound effect (0-1).
   */
  setVolume(effectId: string, volume: number): void {
    const effect = this.effects.get(effectId);
    if (effect) {
      effect.howl.volume(Math.max(0, Math.min(1, volume)));
    }
  }

  /**
   * Fade out and stop a sound effect.
   */
  fadeOut(effectId: string, duration: number = 1000): void {
    const effect = this.effects.get(effectId);
    if (effect?.isLoaded) {
      const currentVolume = effect.howl.volume();
      effect.howl.fade(currentVolume, 0, duration);
      setTimeout(() => effect.howl.stop(), duration);
    }
  }

  /**
   * Play a preview sound, stopping any previous preview.
   * Used for instrument/effect browsers.
   */
  playPreview(effectId: string, options?: SoundEffectPlayOptions): number | undefined {
    // Stop previous preview
    if (this.currentPreview) {
      const prevEffect = this.effects.get(this.currentPreview.effectId);
      prevEffect?.howl.stop(this.currentPreview.soundId);
    }

    const soundId = this.play(effectId, options);
    if (soundId !== undefined) {
      this.currentPreview = { effectId, soundId };
    }
    return soundId;
  }

  /**
   * Stop the current preview sound.
   */
  stopPreview(): void {
    if (this.currentPreview) {
      const effect = this.effects.get(this.currentPreview.effectId);
      effect?.howl.stop(this.currentPreview.soundId);
      this.currentPreview = null;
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
   * Get a loaded effect (undefined if not loaded).
   */
  getLoaded(effectId: string): SoundEffect | undefined {
    const effect = this.effects.get(effectId);
    return effect?.isLoaded ? effect : undefined;
  }

  /**
   * Clear all loaded effects (for cleanup).
   */
  clearAll(): void {
    this.effects.forEach(effect => {
      try {
        effect.howl.unload();
      } catch {
        // Ignore cleanup errors
      }
    });
    this.effects.clear();
    this.loading.clear();
    this.currentPreview = null;
  }
}

// Singleton instance
export const soundEffectLoader = new SoundEffectLoader();
export { SoundEffectLoader };
