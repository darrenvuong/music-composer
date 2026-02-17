/**
 * Demo Registry - Lazy Loading Index
 *
 * Provides metadata for all demo songs without importing any actual composition data.
 * Each demo's data is loaded on demand via dynamic import() when selected by the user.
 *
 * This avoids bundling ~13K+ lines of demo data into the main chunk.
 */

// Re-export types (type-only imports are erased at compile time, no bundle cost)
export type { DemoElement, DemoTuplet, DemoItem, DemoSong } from './demoSongs';

import type { DemoSong } from './demoSongs';
import type { Composition, DrumPattern } from 'types';

/**
 * A single-track demo that uses the DemoSong format.
 * These require conversion to a Composition via the loadDemoSong logic in NotationEditor.
 */
export interface DemoSongEntry {
  type: 'demo-song';
  id: string;
  title: string;
  loader: () => Promise<DemoSong>;
}

/**
 * Result from a composition demo loader that includes drum patterns.
 */
export interface CompositionDemoResult {
  composition: Composition;
  drumPatterns: Record<string, DrumPattern>;
}

/**
 * A multi-track demo that directly provides a Composition.
 * Loader may return a plain Composition or a CompositionDemoResult
 * (which includes drum patterns keyed by track ID).
 */
export interface CompositionDemoEntry {
  type: 'composition';
  id: string;
  title: string;
  description: string;
  buttonColor: string;
  buttonTitle: string;
  loader: () => Promise<Composition | CompositionDemoResult>;
}

export type DemoEntry = DemoSongEntry | CompositionDemoEntry;

/** Type guard to check if a loader result includes drum patterns. */
export function isDemoWithDrumPatterns(
  result: Composition | CompositionDemoResult
): result is CompositionDemoResult {
  return 'drumPatterns' in result && 'composition' in result;
}

// ============================================
// DEMO SONG REGISTRY (DemoSong format)
// ============================================

// Manual demos from demoSongs.ts
export const DEMO_SONG_REGISTRY: DemoSongEntry[] = [
  {
    type: 'demo-song',
    id: 'happyBirthday',
    title: 'Happy Birthday',
    loader: () => import('./demoSongs').then(m => m.happyBirthday),
  },
  {
    type: 'demo-song',
    id: 'featureTest',
    title: 'Feature Test',
    loader: () => import('./demoSongs').then(m => m.featureTest),
  },
  {
    type: 'demo-song',
    id: 'interstellar',
    title: 'Interstellar - Main Theme',
    loader: () => import('./demoSongs').then(m => m.interstellar),
  },
  {
    type: 'demo-song',
    id: 'youCanBecomeAHero',
    title: 'You Can Become a Hero',
    loader: () => import('./demoSongs').then(m => m.youCanBecomeAHero),
  },
  {
    type: 'demo-song',
    id: 'lilium',
    title: 'Lilium',
    loader: () => import('./demoSongs').then(m => m.lilium),
  },
  {
    type: 'demo-song',
    id: 'loneliness',
    title: 'Loneliness',
    loader: () => import('./demoSongs').then(m => m.loneliness),
  },
  {
    type: 'demo-song',
    id: 'vogelImKafig',
    title: 'Vogel im K\u00e4fig',
    loader: () => import('./demoSongs').then(m => m.vogelImKafig),
  },
  // Generated demos from generatedDemos.ts (via demoSongs.ts DEMO_SONGS)
  {
    type: 'demo-song',
    id: 'Euterpe_Dual_Track_Kenzie_Smith_Piano',
    title: 'Euterpe [Dual Track] Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.Euterpe_Dual_Track_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'Guren_no_Yumiya_Kenzie_Smith_Piano_Dual_Track_Updated',
    title: 'Guren no Yumiya - Kenzie Smith Piano [Dual Track Updated]',
    loader: () => import('./generatedDemos').then(m => m.Guren_no_Yumiya_Kenzie_Smith_Piano_Dual_Track_Updated),
  },
  {
    type: 'demo-song',
    id: 'Ninelie_Kenzie_Smith_Piano',
    title: 'Ninelie - Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.Ninelie_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'Sincerely_Kenzie_Smith_Piano',
    title: 'Sincerely - Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.Sincerely_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'The_Name_of_Life_Kenzie_Smith_Piano',
    title: 'The Name of Life - Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.The_Name_of_Life_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'Vogel_im_K_fig_Kenzie_Smith_Piano',
    title: 'Vogel im K\u00e4fig - Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.Vogel_im_K_fig_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'You_Can_Become_a_Hero_Kenzie_Smith_Piano',
    title: 'You Can Become a Hero - Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.You_Can_Become_a_Hero_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'YouSeeBIGGIRL_Kenzie_Smith_Piano',
    title: 'YouSeeBIGGIRL - Kenzie Smith Piano',
    loader: () => import('./generatedDemos').then(m => m.YouSeeBIGGIRL_Kenzie_Smith_Piano),
  },
  {
    type: 'demo-song',
    id: 'zimmer_hans_interstellar_main_theme',
    title: 'zimmer_hans_interstellar_main_theme',
    loader: () => import('./generatedDemos').then(m => m.zimmer_hans_interstellar_main_theme),
  },
];

// ============================================
// COMPOSITION DEMO REGISTRY (Composition format)
// ============================================

export const COMPOSITION_DEMO_REGISTRY: CompositionDemoEntry[] = [
  {
    type: 'composition',
    id: 'stringsOverlapDebug',
    title: 'Strings Overlap Debug',
    description: 'Titanic.mid track 2 extracted overlap pair (single vs overlapping)',
    buttonColor: '#6a1b9a',
    buttonTitle: 'Load strings overlap debug (single note vs overlap pair)',
    loader: () => import('./stringsOverlapDebugDemo').then(m => m.getStringsOverlapDebugDemo()),
  },
  {
    type: 'composition',
    id: 'multiTrackDemo',
    title: 'Multi-Track Demo',
    description: 'Piano, Violin, Cello, Flute, Timpani',
    buttonColor: '#4caf50',
    buttonTitle: 'Load multi-track demo (Piano + Cello)',
    loader: () => import('./multiTrackDemo').then(m => m.getMultiTrackDemo()),
  },
  {
    type: 'composition',
    id: 'newInstrumentsDemo',
    title: 'New Instruments',
    description: 'Guitar, Bass, Sax, Harp, Celesta',
    buttonColor: '#ff9800',
    buttonTitle: 'Load new instruments demo (Guitar, Bass, Sax, Harp, Celesta)',
    loader: () => import('./newInstrumentsDemo').then(m => m.getNewInstrumentsDemo()),
  },
  {
    type: 'composition',
    id: 'drumPatternDemo',
    title: 'Drum Patterns',
    description: 'Rock Beat (Acoustic Kit) + 808 Beat (Electronic)',
    buttonColor: '#e91e63',
    buttonTitle: 'Load drum pattern demo (Rock Beat + 808 Beat)',
    loader: () => import('./drumPatternDemos').then(m => m.getDrumPatternDemo()),
  },
];
