import * as Font from 'expo-font';
import { Platform } from 'react-native';

let fontsLoaded = false;

// Try to import text measurement initializer for native platforms
let initializeTextMeasurement: (() => void) | null = null;
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const vexflowRN = require('vexflow-react-native-svg');
    initializeTextMeasurement = vexflowRN.initializeTextMeasurement;
  } catch {
    // Package not available
  }
}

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

  // Initialize text measurement for vexflow-react-native-svg on native platforms
  if (initializeTextMeasurement) {
    initializeTextMeasurement();
  }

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
