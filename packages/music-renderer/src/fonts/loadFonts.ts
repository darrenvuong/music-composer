import * as Font from 'expo-font';

let fontsLoaded = false;

/**
 * Font assets to load for VexFlow rendering.
 * These must be provided by the consuming app.
 */
export interface MusicFontAssets {
  Bravura: number; // Font.FontSource (require result)
  Academico: number; // Font.FontSource (require result)
}

/**
 * Load music fonts required for VexFlow rendering.
 * Call this once at app startup before any VexFlow rendering.
 *
 * IMPORTANT: VexFlow renders incorrectly without fonts loaded first.
 * Shows empty boxes instead of music glyphs if fonts not ready.
 *
 * @param assets - Font assets from require() calls in the mobile app
 *
 * @example
 * ```typescript
 * await loadMusicFonts({
 *   Bravura: require('./assets/fonts/Bravura.otf'),
 *   Academico: require('./assets/fonts/Academico.otf'),
 * });
 * ```
 */
export async function loadMusicFonts(assets: MusicFontAssets): Promise<void> {
  if (fontsLoaded) return;

  await Font.loadAsync({
    Bravura: assets.Bravura,
    Academico: assets.Academico,
  });

  fontsLoaded = true;
}

/**
 * Check if music fonts are loaded.
 */
export function areMusicFontsLoaded(): boolean {
  return fontsLoaded;
}

/**
 * Reset font loading state (for testing).
 * @internal
 */
export function _resetFontsLoadedState(): void {
  fontsLoaded = false;
}
